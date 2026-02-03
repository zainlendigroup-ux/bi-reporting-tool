import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

export async function POST(req: Request) {
  try {
    const { name, type, config, tenantId } = await req.json();

    if (!name || !type || !config) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // In a real app, tenantId would come from the session
    const { data, error } = await supabase
      .from('data_sources')
      .insert({
        name,
        type,
        config,
        tenant_id: tenantId,
        is_active: true
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { data, error } = await supabase
      .from('data_sources')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

