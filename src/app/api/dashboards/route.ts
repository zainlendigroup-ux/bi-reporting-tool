import { NextResponse } from 'next/server';
import { supabase } from '@/lib/jobs';

// ── GET: List all dashboards ────────────────────────────────
export async function GET() {
  try {
    const { data, error } = await supabase
      .from('dashboards')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (error: any) {
    console.error('Dashboards GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── POST: Create a new dashboard ────────────────────────────
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, description, layout, widgets, globalFilters, isPublished } = body;

    // Ensure tenant exists
    let tenantId: string;
    const { data: tenant } = await supabase.from('tenants').select('id').limit(1).single();
    if (tenant) {
      tenantId = tenant.id;
    } else {
      const { data: newTenant, error: tErr } = await supabase
        .from('tenants')
        .insert({ name: 'Default Tenant', slug: 'default' })
        .select()
        .single();
      if (tErr) throw tErr;
      tenantId = newTenant.id;
    }

    const { data, error } = await supabase
      .from('dashboards')
      .insert({
        tenant_id: tenantId,
        name: name || 'Untitled Dashboard',
        description: description || '',
        layout: layout || [],
        widgets: widgets || [],
        global_filters: globalFilters || [],
        is_published: isPublished || false,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Dashboards POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── PATCH: Update an existing dashboard ─────────────────────
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, name, description, layout, widgets, globalFilters, isPublished } = body;

    if (!id) return NextResponse.json({ error: 'Dashboard ID required' }, { status: 400 });

    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (layout !== undefined) updates.layout = layout;
    if (widgets !== undefined) updates.widgets = widgets;
    if (globalFilters !== undefined) updates.global_filters = globalFilters;
    if (isPublished !== undefined) updates.is_published = isPublished;

    const { data, error } = await supabase
      .from('dashboards')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Dashboards PATCH Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ── DELETE: Remove a dashboard ──────────────────────────────
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'Dashboard ID required' }, { status: 400 });

    const { error } = await supabase
      .from('dashboards')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Dashboards DELETE Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

