import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSuperAdmin } from '@/lib/auth/admin-emails'
import {
  deleteBlockReason,
  diffBrandIds,
  displayName,
  validateBrandIds,
  validatePassword,
  type NewMemberInput,
} from '@/lib/members/rules'

export type Member = {
  id: string
  email: string
  name: string
  isAdmin: boolean
  brandIds: string[]
  ownedBrandIds: string[]
  lastSignInAt: string | null
}

export type BrandOption = { id: string; name: string; color: string | null }

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string }

async function loadBrands() {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('brands')
    .select('id, name, color, owner_id')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}

async function findUser(userId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.getUserById(userId)
  if (error || !data.user) return null
  return data.user
}

export async function listMembers(): Promise<{ members: Member[]; brands: BrandOption[] }> {
  const admin = createAdminClient()
  const [usersRes, links, brands] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from('brand_users').select('brand_id, user_id'),
    loadBrands(),
  ])
  if (usersRes.error) throw new Error(usersRes.error.message)
  if (links.error) throw new Error(links.error.message)

  const members: Member[] = usersRes.data.users.map((u) => {
    const email = u.email ?? ''
    return {
      id: u.id,
      email,
      name: displayName(u.user_metadata?.name as string | undefined, email),
      isAdmin: isSuperAdmin(email),
      brandIds: (links.data ?? []).filter((l) => l.user_id === u.id).map((l) => l.brand_id),
      ownedBrandIds: brands.filter((b) => b.owner_id === u.id).map((b) => b.id),
      lastSignInAt: u.last_sign_in_at ?? null,
    }
  })
  members.sort((a, b) =>
    a.isAdmin !== b.isAdmin ? (a.isAdmin ? -1 : 1) : a.name.localeCompare(b.name, 'ko')
  )

  return { members, brands: brands.map(({ id, name, color }) => ({ id, name, color })) }
}

export async function createMember(input: NewMemberInput): Promise<Result<{ id: string }>> {
  const brands = await loadBrands()
  const checked = validateBrandIds(input.brandIds, brands.map((b) => b.id))
  if (!checked.ok) return { ok: false, status: 400, error: checked.error }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { name: input.name },
  })
  if (error || !data.user) {
    const duplicate = error?.code === 'email_exists' || /already/i.test(error?.message ?? '')
    return duplicate
      ? { ok: false, status: 409, error: '이미 등록된 이메일입니다' }
      : { ok: false, status: 500, error: error?.message ?? '회원 생성 실패' }
  }

  const newId = data.user.id
  if (checked.value.length > 0) {
    const { error: linkErr } = await admin
      .from('brand_users')
      .insert(checked.value.map((brandId) => ({ brand_id: brandId, user_id: newId, role: 'member' })))
    if (linkErr) {
      // 반쯤 만들어진 회원이 남지 않도록 롤백 — 롤백도 실패하면 관리자에게 알림
      const { error: rollbackErr } = await admin.auth.admin.deleteUser(newId)
      const suffix = rollbackErr
        ? ` (생성된 계정 삭제도 실패했습니다 — 회원 목록에서 ${input.email} 계정을 직접 삭제하세요)`
        : ''
      return { ok: false, status: 500, error: `브랜드 지정 실패: ${linkErr.message}${suffix}` }
    }
  }
  return { ok: true, id: newId }
}

export async function updateMember(
  userId: string,
  input: { name?: unknown; brandIds?: unknown }
): Promise<Result> {
  const target = await findUser(userId)
  if (!target) return { ok: false, status: 404, error: '회원을 찾을 수 없습니다' }

  // 1) 모든 검증을 쓰기보다 먼저 — 일부만 반영되는 상태를 만들지 않음
  let name: string | null = null
  if (input.name !== undefined) {
    name = typeof input.name === 'string' ? input.name.trim() : ''
    if (!name) return { ok: false, status: 400, error: '이름을 입력해주세요' }
  }
  let brandIds: string[] | null = null
  if (input.brandIds !== undefined) {
    if (isSuperAdmin(target.email)) {
      return { ok: false, status: 400, error: '관리자는 모든 브랜드에 접근합니다' }
    }
    const brands = await loadBrands()
    const checked = validateBrandIds(input.brandIds, brands.map((b) => b.id))
    if (!checked.ok) return { ok: false, status: 400, error: checked.error }
    brandIds = checked.value
  }

  // 2) 쓰기
  const admin = createAdminClient()
  if (name !== null) {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      user_metadata: { ...target.user_metadata, name },
    })
    if (error) return { ok: false, status: 500, error: error.message }
  }

  if (brandIds !== null) {
    const { data: current, error: curErr } = await admin
      .from('brand_users')
      .select('brand_id')
      .eq('user_id', userId)
    if (curErr) return { ok: false, status: 500, error: curErr.message }

    const { add, remove } = diffBrandIds((current ?? []).map((r) => r.brand_id), brandIds)
    if (add.length > 0) {
      const { error } = await admin
        .from('brand_users')
        .insert(add.map((brandId) => ({ brand_id: brandId, user_id: userId, role: 'member' })))
      if (error) return { ok: false, status: 500, error: error.message }
    }
    if (remove.length > 0) {
      const { error } = await admin
        .from('brand_users')
        .delete()
        .eq('user_id', userId)
        .in('brand_id', remove)
      if (error) return { ok: false, status: 500, error: error.message }
    }
  }
  return { ok: true }
}

export async function resetPassword(userId: string, password: unknown): Promise<Result> {
  const pwError = validatePassword(password)
  if (pwError) return { ok: false, status: 400, error: pwError }
  const target = await findUser(userId)
  if (!target) return { ok: false, status: 404, error: '회원을 찾을 수 없습니다' }
  if (isSuperAdmin(target.email)) {
    return { ok: false, status: 400, error: '관리자 비밀번호는 본인이 직접 변경하세요' }
  }
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(userId, { password: password as string })
  if (error) return { ok: false, status: 500, error: error.message }
  return { ok: true }
}

export async function deleteMember(userId: string, actorId: string): Promise<Result> {
  const target = await findUser(userId)
  if (!target) return { ok: false, status: 404, error: '회원을 찾을 수 없습니다' }

  const admin = createAdminClient()
  const { count, error: ownErr } = await admin
    .from('brands')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', userId)
  if (ownErr) return { ok: false, status: 500, error: ownErr.message }

  const reason = deleteBlockReason(
    { id: userId, email: target.email ?? '', ownedBrandCount: count ?? 0 },
    actorId
  )
  if (reason) return { ok: false, status: 400, error: reason }

  // order-manager(CRA) 시절 profiles 행이 auth.users를 참조하면 삭제가 막히므로 먼저 정리.
  // 계정 삭제가 실패하면 지웠던 profiles 행을 되돌려 반쯤 삭제된 상태를 남기지 않는다.
  const { data: profile } = await admin.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (profile) await admin.from('profiles').delete().eq('id', userId)

  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) {
    if (profile) await admin.from('profiles').insert(profile)
    return { ok: false, status: 500, error: `계정 삭제 실패: ${error.message}` }
  }
  return { ok: true }
}
