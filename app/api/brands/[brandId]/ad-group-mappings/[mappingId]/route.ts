import { NextResponse } from 'next/server'
import { requireBrandAccess } from '@/lib/auth/guards'
import { createAdminClient } from '@/lib/supabase/admin'

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ brandId: string; mappingId: string }> }
) {
  const { brandId, mappingId } = await ctx.params
  const access = await requireBrandAccess(brandId)
  if ('response' in access) return access.response

  const admin = createAdminClient()
  const { error } = await admin
    .from('ad_group_category_mappings')
    .delete()
    .eq('id', mappingId)
    .eq('brand_id', brandId)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
