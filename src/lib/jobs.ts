import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export const supabase = createClient(supabaseUrl, supabaseServiceKey)

export async function createRefreshJob(reportId: string, tenantId: string) {
  const { data, error } = await supabase
    .from('audit_logs')
    .insert({
      tenant_id: tenantId,
      action: 'REFRESH_STARTED',
      resource_type: 'report',
      resource_id: reportId,
      metadata: { status: 'pending' }
    })
  
  return { data, error }
}

