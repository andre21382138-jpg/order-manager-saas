# 회원 관리 + 회원별 브랜드 권한 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 관리자(SUPER_ADMIN_EMAILS)가 SaaS 안에서 사내 담당자 계정을 만들고 담당 브랜드를 지정하며, 담당자는 맡은 브랜드의 조회·설정 변경을 할 수 있게 한다.

**Architecture:** 관리자 판정은 환경변수 기반 순수 함수 + 서버 가드. 회원 CRUD는 `/api/admin/members/*` 라우트에서 service role(`createAdminClient`)로 처리하고, 담당 권한은 기존 `brand_users` + RLS(`user_has_brand_access`)를 그대로 쓴다. 모든 브랜드 owner를 관리자로 통일(057)해 관리자의 전체 접근을 RLS로 보장한다.

**Tech Stack:** Next.js 16 App Router + TypeScript, Supabase (`@supabase/ssr`, `@supabase/supabase-js` auth.admin), Tailwind v4 + shadcn/ui(button/card/dialog/input/label), Vitest(신규, 순수 함수 테스트용).

**Spec:** `docs/superpowers/specs/2026-12-08-member-management-design.md`

## Global Constraints

- 관리자 = `SUPER_ADMIN_EMAILS` (쉼표 구분, 앞뒤 공백 제거, 대소문자 무시). 현재 값 `ssakwon@kbh.kr`.
- 비밀번호 최소 8자. 오류 문구: `비밀번호는 8자 이상이어야 합니다.`
- 이메일 중복 오류 문구: `이미 등록된 이메일입니다`
- 회원 이름은 `user_metadata.name`에 저장. 이름 없으면 이메일 `@` 앞부분 표시.
- service role 클라이언트(`@/lib/supabase/admin`, `server-only`)는 서버 코드에서만 import.
- 모든 관리자 API는 첫 줄에서 `requireSuperAdmin()`; 관리자 아니면 403 `{ error: 'forbidden' }`, 비로그인 401 `{ error: 'unauthorized' }` (기존 라우트 형식과 동일).
- 화면은 모바일(375px) 우선: 회원 목록은 모바일 카드, `md` 이상 표.
- 라벨은 한글, DB 컬럼/코드는 영문.
- DB 스키마 변경 없음. 057은 데이터 변경만.
- 브랜드 id: 팔레오 `fd66b113-548b-44b0-8510-b7f49e302145`, 코코엘 `0a37b281-f262-4402-979c-e63a739bee53`, 아프리모 `02616464-3214-4909-999a-170376bd1dc6`, 보나데아 `ca2b2045-21ad-4728-be50-64d9bd522389`, 시크릿버진 `7fccb026-c97d-4153-bf41-21e05667aa8a`, 인투메디 `76cf891d-5a6e-40b0-bde3-6029195ec73a`.
- 사용자 id: ssakwon `4bfab62c-f8b7-4c07-b170-70485e4a6266`, dami2022 `548510d4-1ecf-4da3-9d52-2caabc2cfbe5`.

## Review Focus

1. `SUPER_ADMIN_EMAILS`에 대문자·공백·빈 항목이 섞여 있어도(`" SSAKWON@kbh.kr , "`) 관리자로 인식되고, 빈 문자열/미설정이면 아무도 관리자가 아니다 → Task 1 테스트.
2. 회원 추가/편집 요청의 `brandIds`에 존재하지 않는 id나 중복이 섞여 오면 저장하지 않고 400 → Task 1 `validateBrandIds` 테스트 + Task 4에서 실제 brands 목록과 대조.
3. 관리자가 자기 자신이나 다른 관리자, 브랜드 owner 계정을 삭제하려 하면 거부(400, 사유 문구) → Task 1 `deleteBlockReason` 테스트.
4. 담당 브랜드가 0개인 담당자가 로그인하면 `/brands`에서 "브랜드 추가" 대신 "담당 브랜드가 없습니다. 관리자에게 문의하세요."를 본다 (리다이렉트 루프 없음) → Task 5 수동 검증 항목.
5. createUser 성공 후 brand_users 저장이 실패하면 방금 만든 계정을 지워 반쯤 만들어진 회원이 남지 않는다 → Task 4 `createMember` 구현 단계에 명시.

---

## File Structure

| 파일 | 책임 |
|---|---|
| `vitest.config.ts` (신규) | Vitest 설정, `@` alias |
| `lib/auth/admin-emails.ts` (신규) | 순수: `parseAdminEmails`, `isSuperAdmin` |
| `lib/members/rules.ts` (신규) | 순수: 입력 검증, brandIds 검증/차이 계산, 삭제 차단 사유, 표시 이름 |
| `lib/members/rules.test.ts`, `lib/auth/admin-emails.test.ts` (신규) | 단위 테스트 |
| `lib/auth/guards.ts` (신규) | 서버: `requireSuperAdmin`, `requireBrandAccess`, `getIsSuperAdmin` |
| `lib/members/service.ts` (신규) | 서버(service role): 회원 목록/생성/수정/비번/삭제 |
| `app/api/admin/members/route.ts` (신규) | GET 목록, POST 생성 |
| `app/api/admin/members/[userId]/route.ts` (신규) | PATCH 수정, DELETE 삭제 |
| `app/api/admin/members/[userId]/password/route.ts` (신규) | POST 비번 재설정 |
| `app/(dashboard)/admin/members/page.tsx` (신규) | 관리자 페이지(서버, 가드 + 초기 데이터) |
| `components/admin/members-manager.tsx` (신규) | 클라이언트: 목록 + 다이얼로그 4종 |
| `app/(dashboard)/account/password/page.tsx` (신규) | 본인 비밀번호 변경 |
| `supabase/migrations/057_brand_owner_to_admin.sql` (신규) | 소유 브랜드 이전(데이터) |
| 6개 brand 설정 라우트, `app/api/brands/route.ts` | 권한 검사 교체 |
| `components/header.tsx`, `components/brand-switcher.tsx`, `app/(dashboard)/brands/new/page.tsx`, `app/(dashboard)/brands/page.tsx` | 관리자 전용 메뉴/진입점 |

---

### Task 1: 순수 규칙 함수 + Vitest

**Files:**
- Create: `vitest.config.ts`, `lib/auth/admin-emails.ts`, `lib/auth/admin-emails.test.ts`, `lib/members/rules.ts`, `lib/members/rules.test.ts`
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)

**Interfaces:**
- Produces:
  - `parseAdminEmails(raw: string | undefined): string[]` — 소문자·trim·빈 항목 제거
  - `isSuperAdmin(email: string | null | undefined, raw?: string): boolean` — `raw` 기본값 `process.env.SUPER_ADMIN_EMAILS`
  - `validateNewMember(input: unknown): { ok: true; value: { email: string; name: string; password: string; brandIds: string[] } } | { ok: false; error: string }`
  - `validatePassword(pw: unknown): string | null` — 오류 문구 또는 null
  - `validateBrandIds(ids: unknown, knownIds: string[]): { ok: true; value: string[] } | { ok: false; error: string }`
  - `diffBrandIds(current: string[], next: string[]): { add: string[]; remove: string[] }`
  - `deleteBlockReason(target: { id: string; email: string; ownedBrandCount: number }, actorId: string, adminRaw?: string): string | null`
  - `displayName(name: string | null | undefined, email: string): string`

- [ ] **Step 1: Vitest 설치·설정**

Run: `npm i -D vitest` → `vitest.config.ts`에 `resolve.alias: { '@': path.resolve(__dirname, '.') }`, `test.environment: 'node'`. `package.json` scripts에 `"test": "vitest run"`.

- [ ] **Step 2: 실패하는 테스트 작성**

```ts
// lib/auth/admin-emails.test.ts
import { describe, it, expect } from 'vitest'
import { parseAdminEmails, isSuperAdmin } from './admin-emails'

describe('admin emails', () => {
  it('공백/대소문자/빈 항목 정리', () => {
    expect(parseAdminEmails(' SSAKWON@kbh.kr , ,b@x.com')).toEqual(['ssakwon@kbh.kr', 'b@x.com'])
  })
  it('미설정/빈 값이면 아무도 관리자 아님', () => {
    expect(parseAdminEmails(undefined)).toEqual([])
    expect(isSuperAdmin('ssakwon@kbh.kr', '')).toBe(false)
  })
  it('대소문자 무시 매칭', () => {
    expect(isSuperAdmin('SsaKwon@KBH.kr', 'ssakwon@kbh.kr')).toBe(true)
    expect(isSuperAdmin('psy@kbh.kr', 'ssakwon@kbh.kr')).toBe(false)
    expect(isSuperAdmin(null, 'ssakwon@kbh.kr')).toBe(false)
  })
})
```

```ts
// lib/members/rules.test.ts
import { describe, it, expect } from 'vitest'
import { validateNewMember, validatePassword, validateBrandIds, diffBrandIds, deleteBlockReason, displayName } from './rules'

const A = 'aaaaaaaa-0000-0000-0000-000000000001'
const B = 'bbbbbbbb-0000-0000-0000-000000000002'

describe('validatePassword', () => {
  it('8자 미만 거부', () => {
    expect(validatePassword('1234567')).toBe('비밀번호는 8자 이상이어야 합니다.')
    expect(validatePassword('12345678')).toBeNull()
    expect(validatePassword(undefined)).toBe('비밀번호는 8자 이상이어야 합니다.')
  })
})

describe('validateNewMember', () => {
  it('정상 입력은 이메일 소문자·trim', () => {
    const r = validateNewMember({ email: ' New@KBH.kr ', name: ' 김담당 ', password: '12345678', brandIds: [A] })
    expect(r).toEqual({ ok: true, value: { email: 'new@kbh.kr', name: '김담당', password: '12345678', brandIds: [A] } })
  })
  it('이메일 형식 오류', () => {
    expect(validateNewMember({ email: 'nope', name: 'x', password: '12345678', brandIds: [] }))
      .toEqual({ ok: false, error: '이메일 형식이 올바르지 않습니다' })
  })
  it('이름 빈 값 오류', () => {
    expect(validateNewMember({ email: 'a@b.com', name: '  ', password: '12345678', brandIds: [] }))
      .toEqual({ ok: false, error: '이름을 입력해주세요' })
  })
  it('비밀번호 짧음', () => {
    expect(validateNewMember({ email: 'a@b.com', name: 'x', password: '123', brandIds: [] }))
      .toEqual({ ok: false, error: '비밀번호는 8자 이상이어야 합니다.' })
  })
})

describe('validateBrandIds', () => {
  it('알 수 없는 id 거부', () => {
    expect(validateBrandIds([A, 'zzz'], [A, B])).toEqual({ ok: false, error: '존재하지 않는 브랜드가 포함되어 있습니다' })
  })
  it('중복 제거, 배열 아니면 거부', () => {
    expect(validateBrandIds([A, A, B], [A, B])).toEqual({ ok: true, value: [A, B] })
    expect(validateBrandIds('x', [A])).toEqual({ ok: false, error: 'brandIds는 배열이어야 합니다' })
    expect(validateBrandIds([], [A])).toEqual({ ok: true, value: [] })
  })
})

describe('diffBrandIds', () => {
  it('추가/삭제 계산', () => {
    expect(diffBrandIds([A], [B])).toEqual({ add: [B], remove: [A] })
    expect(diffBrandIds([A, B], [A, B])).toEqual({ add: [], remove: [] })
  })
})

describe('deleteBlockReason', () => {
  const admins = 'ssakwon@kbh.kr'
  it('자기 자신', () => {
    expect(deleteBlockReason({ id: 'u1', email: 'x@y.com', ownedBrandCount: 0 }, 'u1', admins)).toBe('자기 자신은 삭제할 수 없습니다')
  })
  it('관리자 계정', () => {
    expect(deleteBlockReason({ id: 'u2', email: 'SSAKWON@kbh.kr', ownedBrandCount: 0 }, 'u1', admins)).toBe('관리자 계정은 삭제할 수 없습니다')
  })
  it('브랜드 소유자', () => {
    expect(deleteBlockReason({ id: 'u3', email: 'd@kbh.kr', ownedBrandCount: 2 }, 'u1', admins)).toBe('브랜드를 소유한 계정은 삭제할 수 없습니다')
  })
  it('일반 담당자는 허용', () => {
    expect(deleteBlockReason({ id: 'u4', email: 'p@kbh.kr', ownedBrandCount: 0 }, 'u1', admins)).toBeNull()
  })
})

describe('displayName', () => {
  it('이름 없으면 이메일 앞부분', () => {
    expect(displayName(null, 'ceo@kbh.kr')).toBe('ceo')
    expect(displayName(' 백승연 ', 'psy@kbh.kr')).toBe('백승연')
  })
})
```

- [ ] **Step 3: 실패 확인**

Run: `npm test`
Expected: FAIL (모듈 없음)

- [ ] **Step 4: `lib/auth/admin-emails.ts`, `lib/members/rules.ts` 구현**

이메일 형식은 `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. 두 파일 모두 `server-only`·Supabase import 없이 순수 함수로.

- [ ] **Step 5: 통과 확인**

Run: `npm test`
Expected: 모든 테스트 PASS

- [ ] **Step 6: Commit**

```bash
git add vitest.config.ts package.json package-lock.json lib/auth/admin-emails.ts lib/auth/admin-emails.test.ts lib/members/rules.ts lib/members/rules.test.ts
git commit -m "feat(members): 관리자 판정·회원 입력 규칙 순수 함수 + vitest"
```

---

### Task 2: 서버 가드 + 담당자 설정 권한 열기 + 브랜드 추가 관리자 전용

**Files:**
- Create: `lib/auth/guards.ts`
- Modify: `app/api/brands/[brandId]/ad-group-mappings/route.ts`, `.../ad-group-mappings/[mappingId]/route.ts`, `.../ad-group-mappings/import/route.ts`, `.../category-mappings/route.ts`, `.../category-mappings/import/route.ts`, `.../products-sync/route.ts`, `app/api/brands/route.ts`

**Interfaces:**
- Consumes: `isSuperAdmin` (Task 1)
- Produces (`lib/auth/guards.ts`, `import 'server-only'`):
  - `getIsSuperAdmin(): Promise<{ user: User | null; isAdmin: boolean }>` — 페이지/헤더용
  - `requireSuperAdmin(): Promise<{ user: User } | { response: NextResponse }>` — 401/403 응답 포함
  - `requireBrandAccess(brandId: string): Promise<{ user: User; supabase: SupabaseClient } | { response: NextResponse }>` — 세션 클라이언트로 `brands.select('id').eq('id', brandId).maybeSingle()`; RLS가 접근 불가 브랜드를 숨기므로 없으면 기존과 같은 404 `{ error: '브랜드를 찾을 수 없습니다' }`

- [ ] **Step 1: `lib/auth/guards.ts` 구현** (위 시그니처)

- [ ] **Step 2: 6개 라우트의 `owner_id` 검사를 `requireBrandAccess`로 교체**

각 라우트의 "getUser + brands.select('id, owner_id') + owner 비교" 블록을 `const g = await requireBrandAccess(brandId); if ('response' in g) return g.response; const { user, supabase } = g` 로 바꾼다. 이후 로직(service role 사용 등)은 그대로.

- [ ] **Step 3: `POST /api/brands`에 `requireSuperAdmin` 적용**

- [ ] **Step 4: 남은 owner 검사 없는지 확인**

Run: `grep -rn "owner_id !== user.id" app lib`
Expected: 출력 없음

- [ ] **Step 5: 타입/빌드 확인**

Run: `npx tsc --noEmit && npm test`
Expected: 오류 없음, 테스트 PASS

- [ ] **Step 6: Commit**

```bash
git add lib/auth/guards.ts app/api/brands
git commit -m "feat(auth): 브랜드 설정 API를 담당자 권한 기준으로, 브랜드 추가는 관리자 전용"
```

---

### Task 3: 057 마이그레이션 — 브랜드 소유자를 관리자로

**Files:**
- Create: `supabase/migrations/057_brand_owner_to_admin.sql`

- [ ] **Step 1: SQL 작성**

한 트랜잭션에서:
1. `INSERT INTO brand_users (brand_id, user_id, role) SELECT id, '548510d4-1ecf-4da3-9d52-2caabc2cfbe5', 'member' FROM brands WHERE owner_id = '548510d4-1ecf-4da3-9d52-2caabc2cfbe5' ON CONFLICT (brand_id, user_id) DO NOTHING;`
2. `UPDATE brands SET owner_id = '4bfab62c-f8b7-4c07-b170-70485e4a6266' WHERE owner_id = '548510d4-1ecf-4da3-9d52-2caabc2cfbe5';`

파일 상단 주석에 목적·적용일 기록 (기존 054~056 형식).

- [ ] **Step 2: 사용자에게 Supabase SQL Editor 실행 요청** (SQL은 하나씩 안내)

- [ ] **Step 3: 적용 확인** (service role 스크립트)

Expected: `brands`의 owner_id가 6개 모두 ssakwon; dami2022의 brand_users = 아프리모·보나데아·시크릿버진·인투메디 4개.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/057_brand_owner_to_admin.sql
git commit -m "chore(db): 057 브랜드 소유자를 관리자로 통일 (dami2022 → 담당자)"
```

---

### Task 4: 회원 관리 서비스 + API

**Files:**
- Create: `lib/members/service.ts`, `app/api/admin/members/route.ts`, `app/api/admin/members/[userId]/route.ts`, `app/api/admin/members/[userId]/password/route.ts`

**Interfaces:**
- Consumes: Task 1 규칙 함수 전부, `requireSuperAdmin` (Task 2), `createAdminClient`
- Produces:
  - 타입 `Member = { id: string; email: string; name: string; isAdmin: boolean; brandIds: string[]; ownedBrandIds: string[]; lastSignInAt: string | null }`
  - 타입 `BrandOption = { id: string; name: string; color: string | null }`
  - `listMembers(): Promise<{ members: Member[]; brands: BrandOption[] }>` — `auth.admin.listUsers({ perPage: 1000 })`, `brand_users`, `brands(id,name,color,owner_id)`; 정렬: 관리자 먼저, 그다음 이름순
  - `createMember(input: { email; name; password; brandIds }): Promise<{ ok: true; id: string } | { ok: false; status: number; error: string }>`
  - `updateMember(userId: string, input: { name?: string; brandIds?: string[] }): Promise<{ ok: true } | { ok: false; status: number; error: string }>`
  - `resetPassword(userId: string, password: string): Promise<{ ok: true } | { ok: false; status: number; error: string }>`
  - `deleteMember(userId: string, actorId: string): Promise<{ ok: true } | { ok: false; status: number; error: string }>`
  - API 응답: 성공 `GET → { members, brands }`, `POST → 201 { id }`, PATCH/DELETE/password → `{ ok: true }`; 실패 `{ error }` + status

- [ ] **Step 1: `lib/members/service.ts` 구현** (`import 'server-only'`)
  - `createMember`: `validateBrandIds`로 brands 목록과 대조 → `auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } })`. Supabase 오류 메시지에 `already` 또는 code `email_exists`면 409 `이미 등록된 이메일입니다`. brand_users insert 실패 시 `auth.admin.deleteUser(newId)` 후 500.
  - `updateMember`: name은 `updateUserById(userId, { user_metadata: { ...기존, name } })`; brandIds는 `validateBrandIds` → 현재 brand_users와 `diffBrandIds` → insert/delete. 대상이 관리자면 brandIds 변경 거부(400 `관리자는 모든 브랜드에 접근합니다`).
  - `resetPassword`: `validatePassword` → `updateUserById(userId, { password })`.
  - `deleteMember`: 대상 조회 + owner 브랜드 수 → `deleteBlockReason` → 사유 있으면 400. 없으면 `profiles` 행 삭제(존재 안 해도 무시) → `auth.admin.deleteUser`.
- [ ] **Step 2: 라우트 3개 작성** — 첫 줄 `requireSuperAdmin`, body 파싱 실패 400 `invalid JSON`, POST는 `validateNewMember` 후 `createMember`.
- [ ] **Step 3: 타입 확인**

Run: `npx tsc --noEmit && npm test`
Expected: 오류 없음

- [ ] **Step 4: 로컬 API 스모크 테스트** (`npm run dev`, 관리자 로그인 쿠키로)
  - GET `/api/admin/members` → 200, members에 ssakwon(isAdmin true) 포함
  - POST 잘못된 이메일 → 400 `이메일 형식이 올바르지 않습니다`
  - (담당자 쿠키) GET → 403
- [ ] **Step 5: Commit**

```bash
git add lib/members/service.ts app/api/admin
git commit -m "feat(members): 관리자 회원 관리 API (목록/생성/수정/비번 재설정/삭제)"
```

---

### Task 5: 회원 관리 화면 + 관리자 전용 진입점

**Files:**
- Create: `app/(dashboard)/admin/members/page.tsx`, `components/admin/members-manager.tsx`
- Modify: `components/header.tsx`, `components/brand-switcher.tsx`, `app/(dashboard)/brands/new/page.tsx`, `app/(dashboard)/brands/page.tsx`

**Interfaces:**
- Consumes: `getIsSuperAdmin` (Task 2), `listMembers`, `Member`, `BrandOption` (Task 4), `displayName` (Task 1), API 경로 (Task 4)
- Produces: `MembersManager({ initialMembers: Member[]; brands: BrandOption[]; currentUserId: string })` 클라이언트 컴포넌트; `BrandSwitcher`에 prop `canAddBrand: boolean` 추가

- [ ] **Step 1: 페이지** — 서버 컴포넌트, `getIsSuperAdmin()`이 false면 `redirect('/brands')`; `listMembers()` 결과를 `MembersManager`에 전달.
- [ ] **Step 2: `MembersManager`** — 스펙 6.4 와이어프레임대로. 모바일 카드 / `md:` 표. 다이얼로그 4종(추가·편집·비번·삭제 확인)은 `components/ui/dialog`, 브랜드 선택은 브랜드 색 점 + 네이티브 체크박스. 관리자 행은 "전체 (관리자)" 표시, 편집/비번/삭제 버튼 숨김. 저장 후 `router.refresh()`. API `error` 문구를 다이얼로그 안에 표시.
- [ ] **Step 3: 헤더** — `getIsSuperAdmin()`; 관리자면 "회원 관리"(`/admin/members`) 링크. 모든 로그인 사용자에게 "비밀번호 변경"(`/account/password`) 링크. `BrandSwitcher`에 `canAddBrand={isAdmin}`.
- [ ] **Step 4: 브랜드 추가 진입점** — `BrandSwitcher`는 `canAddBrand`일 때만 "+ 브랜드 추가" 표시. `/brands/new`는 서버 래퍼에서 관리자 아니면 `redirect('/brands')` (기존 클라이언트 폼은 별도 컴포넌트로 분리해 유지).
- [ ] **Step 5: 빈 브랜드 화면** — `/brands`에서 브랜드 0개일 때: 관리자면 "+ 브랜드 추가" 버튼(`/brands/new` 링크), 아니면 `담당 브랜드가 없습니다. 관리자에게 문의하세요.` (기존 disabled 버튼 문구 "Plan 2에서 활성화" 제거).
- [ ] **Step 6: 빌드 + 수동 확인**

Run: `npx tsc --noEmit && npm run build`
Expected: 빌드 성공.
수동(`npm run dev`, 375px/데스크톱): 관리자 회원 추가(아프리모) → 목록 반영; 편집으로 브랜드 변경; 담당자 로그인 시 헤더에 "회원 관리"·"+ 브랜드 추가" 없음, `/admin/members` → `/brands`; 브랜드 0개 담당자는 안내 문구.
- [ ] **Step 7: Commit**

```bash
git add app/(dashboard)/admin components/admin components/header.tsx components/brand-switcher.tsx app/(dashboard)/brands
git commit -m "feat(members): 회원 관리 화면 + 관리자 전용 메뉴/브랜드 추가"
```

---

### Task 6: 본인 비밀번호 변경

**Files:**
- Create: `app/(dashboard)/account/password/page.tsx`

**Interfaces:**
- Consumes: `validatePassword` (Task 1), `createBrowserClient`

- [ ] **Step 1: 페이지 구현** — `app/(auth)/invite/complete-signup/page.tsx`와 같은 폼(새 비밀번호 + 확인, 8자 + 일치 검사), `supabase.auth.updateUser({ password })`. 성공 시 `비밀번호가 변경되었습니다` 표시. 불일치 문구는 complete-signup과 동일하게.
- [ ] **Step 2: 빌드 + 수동 확인** — `npm run build` 성공; 담당자 계정으로 변경 후 재로그인 성공.
- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/account"
git commit -m "feat(account): 본인 비밀번호 변경 화면"
```

---

### Task 7: 배포 + 운영 설정 + 전체 검증

- [ ] **Step 1: 푸시** — `git push` (Vercel 자동 배포). 배포 Ready 확인.
- [ ] **Step 2: Vercel 환경변수 확인** — `SUPER_ADMIN_EMAILS=ssakwon@kbh.kr`가 Production에 있는지 사용자에게 확인 요청 (로컬 `.env.local`에만 있으면 운영에서 관리자 없음).
- [ ] **Step 3: 셀프 가입 차단** — 사용자에게 Supabase → Authentication → Sign In / Providers → "Allow new users to sign up" 끄기 요청.
- [ ] **Step 4: 스펙 8장 검증 시나리오 1~11을 운영 URL에서 순서대로 확인** (사용자와 함께, 테스트 계정은 끝나고 삭제)
- [ ] **Step 5: 작업일지 메모** — 결과를 `work-log/`에 기록 (사용자가 "오늘 작업종료" 시)
