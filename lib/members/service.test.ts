import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── 가짜 Supabase admin 클라이언트 ─────────────────────────────
type Op = { table: string; action: string; args: unknown[] }
type Handler = (op: Op & { chain: { method: string; args: unknown[] }[] }) => unknown
let handler: Handler
const calls: string[] = []
const authResult: Record<string, unknown> = {}

function builder(table: string) {
  const chain: { method: string; args: unknown[] }[] = []
  let action = 'select'
  const self: Record<string, unknown> = {}
  for (const m of ['select', 'insert', 'delete', 'update', 'eq', 'in', 'order', 'maybeSingle', 'single', 'limit']) {
    self[m] = (...args: unknown[]) => {
      if (['select', 'insert', 'delete', 'update'].includes(m) && chain.length === 0) action = m
      chain.push({ method: m, args })
      return self
    }
  }
  self.then = (resolve: (v: unknown) => void) => {
    calls.push(`${table}.${action}`)
    resolve(handler({ table, action, args: chain[0]?.args ?? [], chain }))
  }
  return self
}

const fakeAdmin = {
  from: (t: string) => builder(t),
  auth: {
    admin: {
      getUserById: async () => { calls.push('auth.getUserById'); return authResult.getUserById ?? { data: { user: null }, error: { message: 'User not found' } } },
      createUser: async () => { calls.push('auth.createUser'); return authResult.createUser },
      deleteUser: async () => { calls.push('auth.deleteUser'); return authResult.deleteUser ?? { error: null } },
      updateUserById: async () => { calls.push('auth.updateUserById'); return authResult.updateUserById ?? { error: null } },
      listUsers: async () => ({ data: { users: [] }, error: null }),
    },
  },
}
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => fakeAdmin }))

import { createMember, deleteMember, resetPassword, updateMember } from './service'

const ADMIN = { id: 'admin-id', email: 'ssakwon@kbh.kr', user_metadata: {} }
const MEMBER = { id: 'member-id', email: 'p@kbh.kr', user_metadata: { name: '담당' } }
const BRAND_A = 'aaaaaaaa-0000-0000-0000-000000000001'

beforeEach(() => {
  process.env.SUPER_ADMIN_EMAILS = 'ssakwon@kbh.kr'
  calls.length = 0
  for (const k of Object.keys(authResult)) delete authResult[k]
  handler = ({ table, action }) => {
    if (table === 'brands' && action === 'select') return { data: [{ id: BRAND_A, name: 'A', color: null, owner_id: 'admin-id' }], error: null, count: 0 }
    return { data: [], error: null }
  }
})

describe('updateMember — 검증을 모든 쓰기보다 먼저', () => {
  it('관리자 대상에 brandIds 포함 → 400, 이름도 바꾸지 않음', async () => {
    authResult.getUserById = { data: { user: ADMIN }, error: null }
    const r = await updateMember('admin-id', { name: '새이름', brandIds: [BRAND_A] })
    expect(r).toEqual({ ok: false, status: 400, error: '관리자는 모든 브랜드에 접근합니다' })
    expect(calls).not.toContain('auth.updateUserById')
  })
  it('존재하지 않는 브랜드 포함 → 400, 이름도 바꾸지 않음', async () => {
    authResult.getUserById = { data: { user: MEMBER }, error: null }
    const r = await updateMember('member-id', { name: '새이름', brandIds: ['zzz'] })
    expect(r).toEqual({ ok: false, status: 400, error: '존재하지 않는 브랜드가 포함되어 있습니다' })
    expect(calls).not.toContain('auth.updateUserById')
  })
})

describe('resetPassword', () => {
  it('관리자 대상 거부', async () => {
    authResult.getUserById = { data: { user: ADMIN }, error: null }
    const r = await resetPassword('admin-id', '12345678')
    expect(r).toEqual({ ok: false, status: 400, error: '관리자 비밀번호는 본인이 직접 변경하세요' })
    expect(calls).not.toContain('auth.updateUserById')
  })
  it('없는/잘못된 회원 ID → 404', async () => {
    const r = await resetPassword('not-a-uuid', '12345678')
    expect(r).toEqual({ ok: false, status: 404, error: '회원을 찾을 수 없습니다' })
  })
})

describe('deleteMember — 계정 삭제 실패 시 profiles 복구', () => {
  it('deleteUser 실패 → 지웠던 profiles 행을 다시 넣고 오류 반환', async () => {
    authResult.getUserById = { data: { user: MEMBER }, error: null }
    authResult.deleteUser = { error: { message: 'boom' } }
    const profile = { id: 'member-id', email: 'p@kbh.kr', name: '담당' }
    const inserted: unknown[] = []
    handler = ({ table, action, chain }) => {
      if (table === 'brands') return { data: null, error: null, count: 0 }
      if (table === 'profiles' && action === 'select') return { data: profile, error: null }
      if (table === 'profiles' && action === 'insert') { inserted.push(chain[0].args[0]); return { error: null } }
      return { data: null, error: null }
    }
    const r = await deleteMember('member-id', 'admin-id')
    expect(r).toEqual({ ok: false, status: 500, error: '계정 삭제 실패: boom' })
    expect(inserted).toEqual([profile])
  })
})

describe('createMember — 롤백 실패도 알림', () => {
  it('브랜드 지정 실패 + 롤백 삭제 실패 → 남은 계정 안내', async () => {
    authResult.createUser = { data: { user: { id: 'new-id' } }, error: null }
    authResult.deleteUser = { error: { message: 'rollback boom' } }
    handler = ({ table, action }) => {
      if (table === 'brands') return { data: [{ id: BRAND_A, name: 'A', color: null, owner_id: 'admin-id' }], error: null }
      if (table === 'brand_users' && action === 'insert') return { error: { message: 'insert boom' } }
      return { data: [], error: null }
    }
    const r = await createMember({ email: 'n@kbh.kr', name: '새', password: '12345678', brandIds: [BRAND_A] })
    expect(r).toEqual({
      ok: false,
      status: 500,
      error: '브랜드 지정 실패: insert boom (생성된 계정 삭제도 실패했습니다 — 회원 목록에서 n@kbh.kr 계정을 직접 삭제하세요)',
    })
  })
})
