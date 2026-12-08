import { isSuperAdmin } from '@/lib/auth/admin-emails'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_ERROR = '비밀번호는 8자 이상이어야 합니다.'

export type NewMemberInput = { email: string; name: string; password: string; brandIds: string[] }

export function validatePassword(pw: unknown): string | null {
  if (typeof pw !== 'string' || pw.length < 8) return PASSWORD_ERROR
  return null
}

export function validateNewMember(
  input: unknown
): { ok: true; value: NewMemberInput } | { ok: false; error: string } {
  const o = (input ?? {}) as Record<string, unknown>
  const email = typeof o.email === 'string' ? o.email.trim().toLowerCase() : ''
  if (!EMAIL_RE.test(email)) return { ok: false, error: '이메일 형식이 올바르지 않습니다' }
  const name = typeof o.name === 'string' ? o.name.trim() : ''
  if (!name) return { ok: false, error: '이름을 입력해주세요' }
  const pwError = validatePassword(o.password)
  if (pwError) return { ok: false, error: pwError }
  const brandIds = Array.isArray(o.brandIds) ? (o.brandIds as string[]) : []
  return { ok: true, value: { email, name, password: o.password as string, brandIds } }
}

// 요청의 brandIds를 실제 brands 목록과 대조 (중복 제거)
export function validateBrandIds(
  ids: unknown,
  knownIds: string[]
): { ok: true; value: string[] } | { ok: false; error: string } {
  if (!Array.isArray(ids)) return { ok: false, error: 'brandIds는 배열이어야 합니다' }
  const known = new Set(knownIds)
  const unique = [...new Set(ids)]
  if (unique.some((id) => typeof id !== 'string' || !known.has(id))) {
    return { ok: false, error: '존재하지 않는 브랜드가 포함되어 있습니다' }
  }
  return { ok: true, value: unique as string[] }
}

export function diffBrandIds(current: string[], next: string[]): { add: string[]; remove: string[] } {
  const cur = new Set(current)
  const nxt = new Set(next)
  return {
    add: next.filter((id) => !cur.has(id)),
    remove: current.filter((id) => !nxt.has(id)),
  }
}

export function deleteBlockReason(
  target: { id: string; email: string; ownedBrandCount: number },
  actorId: string,
  adminRaw?: string
): string | null {
  if (target.id === actorId) return '자기 자신은 삭제할 수 없습니다'
  if (isSuperAdmin(target.email, adminRaw ?? process.env.SUPER_ADMIN_EMAILS)) return '관리자 계정은 삭제할 수 없습니다'
  if (target.ownedBrandCount > 0) return '브랜드를 소유한 계정은 삭제할 수 없습니다'
  return null
}

export function displayName(name: string | null | undefined, email: string): string {
  const n = name?.trim()
  return n ? n : email.split('@')[0]
}
