import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

export async function GET() {
  try {
    const [reportsCount, sourcesCount] = await Promise.all([
      supabase.from('reports').select('*', { count: 'exact', head: true }),
      supabase.from('data_sources').select('*', { count: 'exact', head: true })
    ]);

    return NextResponse.json({
      reports: reportsCount.count || 0,
      sources: sourcesCount.count || 0,
      lastRefresh: 'Success' // Placeholder for now
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

