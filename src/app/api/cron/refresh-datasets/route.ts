import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';

export async function GET(req: Request) {
  // Verify Vercel Cron Secret
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    // 1. Find all reports marked for incremental refresh
    const { data: reports } = await supabase
      .from('reports')
      .select('*, data_sources(*)')
      .eq('is_scheduled', true);

    if (!reports) return NextResponse.json({ processed: 0 });

    for (const report of reports) {
      const connector = new SalesforceConnector(report.data_sources.config);
      
      // 2. Perform incremental extract (simplified)
      // In Phase 2, we fetch records modified since last_refresh_at
      const plan = {
        ...report.spec,
        filters: [
          ...(report.spec.filters || []),
          { field: 'SystemModstamp', operator: '>', value: report.last_refresh_at }
        ]
      };

      const result = await connector.execute(plan);
      
      // 3. Update metadata snapshot
      await supabase.from('metadata_snapshots').insert({
        source_id: report.datasource_id,
        payload: result.data,
        version: 'v1'
      });

      // 4. Update report timestamp
      await supabase.from('reports').update({ 
        last_refresh_at: new Date().toISOString() 
      }).eq('id', report.id);
    }

    return NextResponse.json({ processed: reports.length });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

