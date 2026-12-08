import { NextResponse } from 'next/server'
import { requireBrandAccess } from '@/lib/auth/guards'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(
  request: Request,
  ctx: { params: Promise<{ brandId: string }> }
) {
  const { brandId } = await ctx.params
  const access = await requireBrandAccess(brandId)
  if ('response' in access) return access.response
  const { supabase } = access

  const body = await request.json().catch(() => null)
  const mall = typeof body?.mall === 'string' ? body.mall.trim() : ''
  if (!mall) {
    return NextResponse.json({ error: 'mall 필수' }, { status: 400 })
  }

  const { data: cred } = await supabase
    .from('brand_credentials')
    .select('id, channel, channel_account')
    .eq('brand_id', brandId)
    .in('channel', ['cafe24', 'smartstore'])
    .eq('channel_account', mall)
    .single()
  if (!cred) {
    return NextResponse.json(
      { error: '스토어를 찾을 수 없습니다' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()
  const { data: inserted, error: insErr } = await admin
    .from('sync_jobs')
    .insert({
      brand_id: brandId,
      credential_id: cred.id,
      channel: cred.channel,
      job_type: 'products',
      status: 'pending',
    })
    .select('id')
    .single()
  if (insErr) {
    return NextResponse.json({ error: `잡 등록 실패: ${insErr.message}` }, { status: 500 })
  }

  return NextResponse.json({ ok: true, jobId: inserted.id })
}
