import { NextResponse } from 'next/server';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';
import { SnowflakeConnector } from '@/lib/connectors/SnowflakeConnector';
import { supabase } from '@/lib/jobs';
import { compileSpec } from '@/lib/query-planner';
import { migrateSpecV1, ReportSpec } from '@/lib/report-spec';
import { aggregateRows } from '@/lib/aggregation-engine';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    console.log('Query Request Body (keys):', Object.keys(body));

    const { credentials, sourceType, sourceId } = body;

    // ── Token-refresh callback ──────────────────────────
    const onTokenRefresh = async (newAccessToken: string) => {
      if (!sourceId) {
        console.warn('Cannot persist refreshed token: sourceId missing');
        return;
      }
      console.log('Persisting refreshed access token to database...');
      const updatedConfig = { ...credentials, accessToken: newAccessToken };
      await supabase
        .from('data_sources')
        .update({ config: updatedConfig, updated_at: new Date().toISOString() })
        .eq('id', sourceId);
    };

    let result: { data: any[]; total: number };
    let meta = { queryType: 'detail', aggregated: false };

    // ════════════════════════════════════════════════════
    // V2 path: spec-driven (Tableau Foundations)
    // ════════════════════════════════════════════════════
    if (body.spec?.version === 2) {
      const spec: ReportSpec = body.spec;
      const baseObject: string = body.baseObject;
      const fieldMetadata = body.fieldMetadata || {};
      const virtualJoins = body.virtualJoins || [];

      const planResult = compileSpec(spec, baseObject, fieldMetadata, virtualJoins);
      const plan = planResult.soqlPlan;
      plan.baseObject = baseObject;

      if (sourceType === 'snowflake') {
        const connector = new SnowflakeConnector(credentials);
        result = await connector.execute(plan);
      } else {
        const connector = new SalesforceConnector(credentials, onTokenRefresh);
        if (plan.virtualJoins?.length) {
          result = await connector.executeWithVirtualJoins(plan);
        } else {
          result = await connector.execute(plan);
        }
      }

      // Client-side aggregation (when SOQL pushdown wasn't possible)
      if (planResult.clientAggregation && planResult.measures.length > 0) {
        result.data = aggregateRows(result.data, planResult.dimensions, planResult.measures);
        meta.aggregated = true;
      }

      meta.queryType = planResult.queryType;
      if (planResult.queryType === 'aggregate') meta.aggregated = true;

      console.log(`V2 query complete: ${result.data.length} records, queryType=${meta.queryType}, aggregated=${meta.aggregated}`);
    }
    // ════════════════════════════════════════════════════
    // V1 path: legacy plan-based (backward compatible)
    // ════════════════════════════════════════════════════
    else {
      const { plan } = body;

      if (sourceType === 'snowflake') {
        if (!credentials?.account) {
          return NextResponse.json({ error: 'Missing Snowflake credentials' }, { status: 400 });
        }
        const connector = new SnowflakeConnector(credentials);
        result = await connector.execute(plan);
      } else {
        if (!credentials?.accessToken) {
          return NextResponse.json({ error: 'Missing Salesforce credentials' }, { status: 400 });
        }
        const connector = new SalesforceConnector(credentials, onTokenRefresh);
        if (plan.virtualJoins?.length) {
          result = await connector.executeWithVirtualJoins(plan);
        } else {
          result = await connector.execute(plan);
        }
      }
    }

    return NextResponse.json({ ...result, meta });
  } catch (error: any) {
    console.error('Query execution error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
