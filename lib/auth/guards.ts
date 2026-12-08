import 'server-only'
import { NextResponse } from 'next/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase/server'
import { isSuperAdmin } from '@/lib/auth/admin-emails'

// 페이지/헤더용: 로그인 사용자와 관리자 여부
export async function getIsSuperAdmin(): Promise<{ user: User | null; isAdmin: boolean }> {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { user, isAdmin: isSuperAdmin(user?.email) }
}

// 관리자 전용 API 가드
export async function requireSuperAdmin(): Promise<{ user: User } | { response: NextResponse }> {
  const { user, isAdmin } = await getIsSuperAdmin()
  if (!user) return { response: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) }
  if (!isAdmin) return { response: NextResponse.json({ error: 'forbidden' }, { status: 403 }) }
  return { user }
}

// 브랜드 설정 API 가드 — RLS(user_has_brand_access)가 접근 불가 브랜드를 숨기므로
// 세션 클라이언트로 조회되면 소유자 또는 담당자
export async function requireBrandAccess(
  brandId: string
): Promise<{ user: User; supabase: SupabaseClient } | { response: NextResponse }> {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { response: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) }
  const { data: brand } = await supabase.from('brands').select('id').eq('id', brandId).maybeSingle()
  if (!brand) {
    return { response: NextResponse.json({ error: '브랜드를 찾을 수 없습니다' }, { status: 404 }) }
  }
  return { user, supabase }
}
