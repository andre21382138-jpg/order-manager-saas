import { NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/auth/guards'
import { validateNewMember } from '@/lib/members/rules'
import { createMember, listMembers } from '@/lib/members/service'

export async function GET() {
  const admin = await requireSuperAdmin()
  if ('response' in admin) return admin.response

  try {
    return NextResponse.json(await listMembers())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const admin = await requireSuperAdmin()
  if ('response' in admin) return admin.response

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON' }, { status: 400 })
  }

  const checked = validateNewMember(payload)
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 })

  const result = await createMember(checked.value)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ id: result.id }, { status: 201 })
}
