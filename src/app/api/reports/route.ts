import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

export async function POST(req: Request) {
  try {
    const { name, description, typeId, datasourceId, spec } = await req.json();

    // 1. Ensure a tenant exists (Auto-lookup/create for Phase 1)
    let tenantId;
    const { data: tenant } = await supabase.from('tenants').select('id').limit(1).single();
    if (tenant) {
      tenantId = tenant.id;
    } else {
      const { data: newTenant, error: tError } = await supabase
        .from('tenants')
        .insert({ name: 'Default Tenant', slug: 'default' })
        .select()
        .single();
      if (tError) throw tError;
      tenantId = newTenant.id;
    }

    // 2. Save the report metadata
    const { data, error } = await supabase
      .from('reports')
      .insert({
        name,
        description,
        report_type_id: typeId,
        datasource_id: datasourceId,
        spec, // JSONB containing fields, filters, etc.
        tenant_id: tenantId,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Save Report Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { id, name, description, spec } = await req.json();

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const { data, error } = await supabase
      .from('reports')
      .update({
        name,
        description,
        spec,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Update Report Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { data, error } = await supabase
      .from('reports')
      .select('*, report_types(id, name, base_object, config), data_sources(name)')
      .order('updated_at', { ascending: false });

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
      .from('reports')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
