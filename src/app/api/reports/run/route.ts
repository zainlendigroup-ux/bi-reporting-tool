import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';
import { compileSpec } from '@/lib/query-planner';
import { migrateSpecV1, ReportSpec } from '@/lib/report-spec';
import { aggregateRows } from '@/lib/aggregation-engine';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const reportId = searchParams.get('reportId');

  if (!reportId) return NextResponse.json({ error: 'reportId required' }, { status: 400 });

  try {
    // 1. Fetch Report + Report Type + Data Source
    const { data: report, error } = await supabase
      .from('reports')
      .select(`
        *,
        report_types (*),
        data_sources (*)
      `)
      .eq('id', reportId)
      .single();

    if (error || !report) throw new Error('Report not found');

    // 2. Token refresh callback
    const onTokenRefresh = async (newAccessToken: string) => {
      console.log('Persisting refreshed access token to database...');
      const updatedConfig = { ...report.data_sources.config, accessToken: newAccessToken };
      await supabase
        .from('data_sources')
        .update({ config: updatedConfig, updated_at: new Date().toISOString() })
        .eq('id', report.data_sources.id);
    };

    const connector = new SalesforceConnector(report.data_sources.config, onTokenRefresh);

    // 3. Normalize spec (V1 → V2 migration)
    const spec: ReportSpec = report.spec?.version === 2
      ? report.spec
      : migrateSpecV1(report.spec);

    // 4. Build field metadata from report-type config
    const config = report.report_types.config || {};
    const virtualJoins = config.virtualJoins || [];
    const fieldMetadata: Record<string, any> = {};

    // Native joins
    if (config.joins) {
      config.joins.forEach((join: any) => {
        const prefix = join.name || join.relationshipName;
        [...spec.columns, ...spec.dimensions].forEach(field => {
          if (field.startsWith(prefix + '.')) {
            fieldMetadata[field] = { isChild: join.isChild === true };
          }
        });
      });
    }

    // Virtual joins
    virtualJoins.forEach((vj: any) => {
      [...spec.columns, ...spec.dimensions].forEach(field => {
        if (field.startsWith(vj.name + '.')) {
          fieldMetadata[field] = { isChild: false, isVirtual: true, virtualJoinId: vj.id };
        }
      });
    });

    // 5. Compile spec → query plan
    const planResult = compileSpec(
      spec,
      report.report_types.base_object,
      fieldMetadata,
      virtualJoins.length > 0 ? virtualJoins : undefined
    );

    const plan = planResult.soqlPlan;
    plan.baseObject = report.report_types.base_object;

    // Also carry over child relationship metadata from existing field metadata
    if (report.spec?.fields) {
      report.spec.fields.forEach((f: string) => {
        if (!fieldMetadata[f] && report.spec.fieldMetadata?.[f]) {
          fieldMetadata[f] = report.spec.fieldMetadata[f];
        }
      });
    }

    // 6. Execute
    let result;
    if (plan.virtualJoins?.length) {
      result = await connector.executeWithVirtualJoins(plan);
    } else {
      result = await connector.execute(plan);
    }

    // 7. Client-side aggregation if needed
    let meta = { queryType: planResult.queryType, aggregated: false };
    if (planResult.clientAggregation && planResult.measures.length > 0) {
      result.data = aggregateRows(result.data, planResult.dimensions, planResult.measures);
      meta.aggregated = true;
    }
    if (planResult.queryType === 'aggregate') meta.aggregated = true;

    // 8. Audit
    await supabase.from('audit_logs').insert({
      tenant_id: report.tenant_id,
      action: 'REPORT_EXECUTED',
      resource_type: 'report',
      resource_id: report.id,
      metadata: { rowCount: result.total, queryType: meta.queryType }
    });

    return NextResponse.json({ ...result, meta, spec });
  } catch (error: any) {
    console.error('Report run error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
