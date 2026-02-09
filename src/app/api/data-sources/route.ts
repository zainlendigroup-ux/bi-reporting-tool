import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, type, config, tenantId } = body;

    if (!name || !type || !config) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let targetTenantId = tenantId;
    const { data: existingTenant } = await supabase.from('tenants').select('id').limit(1).maybeSingle();
    
    if (!existingTenant) {
      const { data: newTenant, error: tenantError } = await supabase
        .from('tenants')
        .insert({ name: 'Default Tenant', slug: 'default' })
        .select()
        .single();
      if (tenantError) throw new Error(`Failed to create default tenant: ${tenantError.message}`);
      targetTenantId = newTenant.id;
    } else {
      targetTenantId = existingTenant.id;
    }

    const { data, error } = await supabase
      .from('data_sources')
      .insert({
        name,
        type,
        config,
        tenant_id: targetTenantId,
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

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, name, config } = body;

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const { data, error } = await supabase
      .from('data_sources')
      .update({ name, config })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET() {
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
