import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

export async function POST(req: Request) {
  try {
    const { name, description, datasourceId, baseObject, config, tenantId } = await req.json();

    // Phase 1 Hack: Ensure at least one tenant exists to satisfy foreign key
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
      .from('report_types')
      .insert({
        name,
        description,
        datasource_id: datasourceId,
        base_object: baseObject,
        config,
        tenant_id: targetTenantId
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
    const { id, name, description, config } = await req.json();

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const { data, error } = await supabase
      .from('report_types')
      .update({ name, description, config, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const { error } = await supabase
      .from('report_types')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { data, error } = await supabase
      .from('report_types')
      .select('*, data_sources(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

