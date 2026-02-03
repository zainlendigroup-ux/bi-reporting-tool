import { NextResponse } from 'next/server';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';
import { supabase } from '@/lib/jobs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const objectName = searchParams.get('object');
  const sourceId = searchParams.get('sourceId');

  if (!sourceId) return NextResponse.json({ error: 'sourceId required' }, { status: 400 });

  try {
    // 1. Get source config from Supabase
    const { data: source } = await supabase
      .from('data_sources')
      .select('config')
      .eq('id', sourceId)
      .single();

    if (!source) throw new Error('Data source not found');

    const connector = new SalesforceConnector(source.config);
    
    // 2. Discover metadata (Object list or specific Object details)
    const metadata = await connector.discoverMetadata(objectName || undefined);

    // 3. If it's a specific object, we save the snapshot (schema only, no data)
    if (objectName) {
      await supabase.from('metadata_snapshots').upsert({
        source_id: sourceId,
        payload: metadata,
        version: 'v1',
        created_at: new Date().toISOString()
      }, { onConflict: 'source_id, version' });
    }

    return NextResponse.json(metadata);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

