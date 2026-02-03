import { NextResponse } from 'next/server';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';

export async function POST(req: Request) {
  try {
    const { plan, credentials } = await req.json();
    
    // In a real app, credentials would be fetched from Supabase using the session
    const connector = new SalesforceConnector(credentials) as any;
    
    // Check if it's a large request that needs Bulk API
    let result;
    if (plan.useBulk && connector.extractBulk) {
      const data = await connector.extractBulk(plan);
      result = { data, total: (data as any[]).length };
    } else {
      result = await connector.execute(plan);
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

