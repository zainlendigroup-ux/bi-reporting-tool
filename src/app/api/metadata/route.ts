import { NextResponse } from 'next/server';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';
import { SnowflakeConnector } from '@/lib/connectors/SnowflakeConnector';
import { supabase } from '@/lib/jobs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const objectName = searchParams.get('object');
  const sourceId = searchParams.get('sourceId');

  if (!sourceId) return NextResponse.json({ error: 'sourceId required' }, { status: 400 });

  try {
    // 1. Get source config and type from Supabase
    const { data: source } = await supabase
      .from('data_sources')
      .select('config, type')
      .eq('id', sourceId)
      .single();

    if (!source) throw new Error('Data source not found');

    let connector: SalesforceConnector | SnowflakeConnector;

    if (source.type === 'snowflake') {
      // Snowflake connector
      connector = new SnowflakeConnector(source.config);
    } else {
      // Salesforce connector with token refresh callback
      const onTokenRefresh = async (newAccessToken: string) => {
        console.log('Persisting refreshed access token to database...');
        const updatedConfig = { ...source.config, accessToken: newAccessToken };
        await supabase
          .from('data_sources')
          .update({ config: updatedConfig, updated_at: new Date().toISOString() })
          .eq('id', sourceId);
      };
      connector = new SalesforceConnector(source.config, onTokenRefresh);
    }
    
    // 2. Discover metadata (Object list or specific Object details)
    const metadata = await connector.discoverMetadata(objectName || undefined);

    // 3. If it's a specific object, we save the snapshot (schema only, no data)
    if (objectName && metadata && !metadata.error) {
      await supabase.from('metadata_snapshots').upsert({
        source_id: sourceId,
        payload: metadata,
        version: 'v1',
        created_at: new Date().toISOString()
      }, { onConflict: 'source_id, version' });
    }

    if (metadata && metadata.error) {
      return NextResponse.json({ error: metadata.error }, { status: 500 });
    }

    return NextResponse.json(metadata);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

