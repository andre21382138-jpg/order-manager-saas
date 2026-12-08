import { NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/auth/guards'
import { deleteMember, updateMember } from '@/lib/members/service'

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ userId: string }> }
) {
  const admin = await requireSuperAdmin()
  if ('response' in admin) return admin.response
  const { userId } = await ctx.params

  let payload: { name?: unknown; brandIds?: unknown }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON' }, { status: 400 })
  }

  const result = await updateMember(userId, { name: payload?.name, brandIds: payload?.brandIds })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ userId: string }> }
) {
  const admin = await requireSuperAdmin()
  if ('response' in admin) return admin.response
  const { userId } = await ctx.params

  const result = await deleteMember(userId, admin.user.id)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}
