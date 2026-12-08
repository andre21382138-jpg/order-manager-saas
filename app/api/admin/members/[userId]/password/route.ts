import { NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/auth/guards'
import { resetPassword } from '@/lib/members/service'

export async function POST(
  request: Request,
  ctx: { params: Promise<{ userId: string }> }
) {
  const admin = await requireSuperAdmin()
  if ('response' in admin) return admin.response
  const { userId } = await ctx.params

  let payload: { password?: unknown }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON' }, { status: 400 })
  }

  const result = await resetPassword(userId, payload?.password)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}
