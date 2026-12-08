# 회원 관리 + 회원별 브랜드 권한 — 디자인

- 작성일: 2026-12-08
- 대상: order-manager-saas (https://order-manager-saas-bay.vercel.app)

## 1. 배경과 목적

order-manager(CRA)를 그만 쓰고 SaaS로 완전히 넘어간다. SaaS에는 아직 회원을 만들고 권한을 나눠 주는 화면이 없다.
지금은 Supabase 대시보드에서 `brand_users`에 행을 직접 넣어야 담당자가 브랜드를 볼 수 있다.

목표: **관리자가 SaaS 안에서 사내 담당자 계정을 만들고, 담당자마다 맡을 브랜드를 지정**한다.
담당자는 맡은 브랜드에서 조회뿐 아니라 설정 변경(원가 입력, 카테고리·광고 매핑, 매체 연동, 상품 동기화)까지 한다.

## 2. 사용자

| 역할 | 누구 | 할 수 있는 것 |
|---|---|---|
| 관리자 | `SUPER_ADMIN_EMAILS` 환경변수의 이메일 (현재 `ssakwon@kbh.kr` 1명) | 회원 관리 메뉴, 브랜드 추가, 모든 브랜드 접근 |
| 담당자 | 관리자가 만든 사내 직원 계정 | 지정받은 브랜드의 조회 + 설정 변경 |

외부 업체 가입, 셀프 회원가입은 없다.

## 3. 목표 / 비목표 / 반목표

**목표**
- 관리자 전용 "회원 관리" 화면: 회원 목록, 회원 추가, 브랜드 지정 수정, 비밀번호 재설정, 회원 삭제
- 담당자가 맡은 브랜드의 설정 변경 API를 쓸 수 있게 권한 검사 수정
- 브랜드 추가는 관리자만

**비목표**
- order-manager 회원/역할(profiles) 이전 — 사용자가 명시적으로 제외
- 초대 메일 발송, 이메일 인증
- 브랜드별 권한 단계(조회 전용 vs 편집) — 담당자는 맡은 브랜드 전부 편집 가능
- 관리자를 화면에서 지정하는 기능 (관리자 변경은 환경변수 수정 + 재배포)
- 브랜드 삭제 기능 (현재도 없음)

**반목표 (이렇게 되면 실패)**
- 담당자가 지정받지 않은 브랜드의 데이터를 보거나 바꿀 수 있음
- 담당자가 회원 관리 API를 호출해 자기 권한을 늘릴 수 있음 (UI 숨김만으로 막는 구조)
- 서비스 롤 키가 브라우저로 노출됨

## 4. 현재 구조 (조사 결과)

- 브랜드 접근: RLS `user_has_brand_access(brand_id)` = `brands.owner_id = auth.uid()` 또는 `brand_users`에 행 존재 (migration 048). orders/order_items는 054에서 `user_brand_ids()` 방식으로 교체됨.
- `brand_users(brand_id, user_id, role['member'|'admin'], created_at)` 테이블 존재. RLS `_self_read` 정책 존재.
- 매체 연동 등록/삭제(`app/api/credentials/...`), 카페24 OAuth 콜백, 원가 인라인 편집은 **RLS 기반**이라 담당자도 이미 가능.
- 아래 6개 API는 `brands.owner_id !== user.id`로 막혀 있어 담당자가 못 씀:
  - `app/api/brands/[brandId]/ad-group-mappings/route.ts`
  - `app/api/brands/[brandId]/ad-group-mappings/[mappingId]/route.ts`
  - `app/api/brands/[brandId]/ad-group-mappings/import/route.ts`
  - `app/api/brands/[brandId]/category-mappings/route.ts`
  - `app/api/brands/[brandId]/category-mappings/import/route.ts`
  - `app/api/brands/[brandId]/products-sync/route.ts`
- 브랜드 생성 `POST /api/brands`: 로그인한 누구나 가능, `owner_id = user.id`로 저장. UI 진입점은 `components/brand-switcher.tsx`의 "+ 브랜드 추가"와 `/brands/new`.
- `SUPER_ADMIN_EMAILS=ssakwon@kbh.kr` 환경변수는 정의만 있고 코드에서 안 씀.
- 서버용 관리자 클라이언트 `createAdminClient()`(service role) 존재: `lib/supabase/admin.ts`.
- 회원 이름을 저장할 SaaS 전용 테이블은 없음 (`profiles`는 order-manager용).
- 현재 auth 사용자 6명 (order-manager 시절 계정 포함). brands: 팔레오/코코엘/아프리모(owner ssakwon), 보나데아/시크릿버진/인투메디(owner dami2022).

## 5. 접근 방식

| | 방식 | 장단점 |
|---|---|---|
| **A (선택)** | 관리자 판정은 `SUPER_ADMIN_EMAILS` 환경변수. 회원 생성·권한 변경은 서버 API에서 service role로 처리 | 가장 단순, DB 변경 최소. 관리자 변경 시 재배포 필요 |
| B | 관리자 여부를 DB(회원 테이블 플래그)에 저장 | 화면에서 관리자 지정 가능. 테이블·정책 추가, 관리자 1명인 현재엔 과함 |
| 제외 | 초대 메일(inviteUserByEmail) | SMTP 설정·스팸 변수. 사내 인원엔 직접 생성이 간단 |

사용자가 A를 선택.

## 6. 설계

### 6.1 관리자 판정
- `lib/auth/admin.ts`: `isSuperAdmin(email)` — `SUPER_ADMIN_EMAILS`(쉼표 구분, 공백 제거, 소문자 비교)에 포함 여부.
- `requireSuperAdmin()` 서버 헬퍼: `getUser()` 후 관리자가 아니면 403. 모든 회원 관리 API의 첫 줄.

### 6.2 소유 구조 정리: "소유자 = 관리자, 나머지 = 담당자"
RLS는 환경변수를 못 읽으므로, **모든 브랜드의 owner를 관리자로 통일**해서 관리자의 전체 접근을 RLS로 보장한다. (사용자 승인 2026-12-08)
- 기존: 보나데아/시크릿버진/인투메디의 owner가 dami2022@kbh.kr. → 057에서 owner를 ssakwon으로 이전하고, dami2022는 이 3개 브랜드의 brand_users(member)로 등록 (`ON CONFLICT DO NOTHING`; 현재 dami2022는 아프리모·보나데아·시크릿버진에 이미 member, 인투메디만 추가됨).
- 새 브랜드: 관리자만 만들 수 있고 생성자가 owner → 자동으로 관리자 소유.
- 결과적으로 `brands_write`(owner만 쓰기) 정책은 관리자에게만 열리므로 담당자는 브랜드 자체(이름/색/삭제)를 못 바꾼다. 정책 변경 불필요.
- 회원 관리 화면은 service role로 모든 브랜드 목록을 읽는다.

### 6.3 회원 관리 API (모두 `requireSuperAdmin`, service role 사용)
| 메서드 · 경로 | 동작 |
|---|---|
| `GET /api/admin/members` | auth 사용자 목록 + 각자의 brand_users 브랜드 목록 + 관리자 여부 |
| `POST /api/admin/members` | `{ email, name, password, brandIds[] }` → `auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } })` 후 brand_users insert (role 'member') |
| `PATCH /api/admin/members/[userId]` | `{ name?, brandIds? }` → user_metadata.name 갱신, brandIds는 전체 교체(diff 후 insert/delete) |
| `POST /api/admin/members/[userId]/password` | `{ password }` → `auth.admin.updateUserById` |
| `DELETE /api/admin/members/[userId]` | 자기 자신·관리자 계정·브랜드 owner인 계정은 거부. 그 외: order-manager `profiles` 행 삭제(service role, 없으면 무시) → `auth.admin.deleteUser` (brand_users는 FK cascade) |

- 회원 목록은 auth 사용자 **전체**를 보여준다 (order-manager 시절 계정 포함; 필요 없으면 관리자가 삭제). [내 판단]
- 이름은 SaaS 전용 테이블 대신 `user_metadata.name`에 저장 (새 테이블 불필요). 이름 없으면 이메일 앞부분 표시.
- 비밀번호 최소 8자 (기존 complete-signup 규칙과 동일).
- auth 계정은 order-manager와 공유이므로 SaaS에서 비밀번호 재설정·삭제하면 order-manager 로그인에도 적용된다. 사용자는 SaaS만 쓰기로 해서 허용. [내 판단]
- 057 이후 owner는 관리자뿐이므로 "소유 브랜드" 표시는 관리자 행에만 해당 ("전체 (관리자)").

### 6.4 회원 관리 화면 `/admin/members`
- 서버 컴포넌트에서 관리자 아니면 `/brands`로 redirect.
- 헤더(`components/header.tsx`)에 관리자에게만 "회원 관리" 링크.

```
회원 관리                                        [+ 회원 추가]
──────────────────────────────────────────────────────────────
이름     이메일              담당 브랜드                 
관리자   ssakwon@kbh.kr     전체 (관리자)                    
백승연   psy@kbh.kr         팔레오, 코코엘        [편집] [비번] [삭제]
(이름없음) ceo@kbh.kr       -                     [편집] [비번] [삭제]
──────────────────────────────────────────────────────────────
[회원 추가] 다이얼로그: 이름 / 이메일 / 초기 비밀번호 / 브랜드 체크박스
[편집] 다이얼로그: 이름 / 브랜드 체크박스 (소유 브랜드는 체크 고정)
[비번] 다이얼로그: 새 비밀번호
[삭제] 확인 다이얼로그
```
- 모바일(375px)에서는 표 대신 카드 목록.

### 6.5 담당자 설정 권한 열기
- 6개 API의 `brand.owner_id !== user.id` 검사를 `user_has_brand_access` 기준으로 교체. 방법: 사용자 세션 클라이언트로 `brands`를 조회(RLS가 접근 가능한 브랜드만 반환)해 존재하면 통과 — credentials API와 같은 패턴. 공통 헬퍼 `requireBrandAccess(brandId)`로 묶는다.

### 6.6 브랜드 추가 관리자 전용
- `POST /api/brands`: `requireSuperAdmin` 추가.
- `brand-switcher.tsx`의 "+ 브랜드 추가", `/brands/new` 페이지: 관리자만 보이게/접근 가능하게.

### 6.7 비밀번호 변경 (본인)
- 관리자가 정한 초기 비밀번호를 본인이 바꿀 수 있게 헤더에 "비밀번호 변경" → `/account/password` (기존 complete-signup 화면 로직 재사용, `supabase.auth.updateUser({ password })`).

### 6.8 DB 마이그레이션 (057, 데이터만)
- dami2022 소유 브랜드 3개 → brand_users(dami2022, member) 보장 후 `brands.owner_id`를 ssakwon으로 변경. 한 트랜잭션.
- 스키마 변경 없음.

### 6.9 셀프 회원가입 차단 (운영 설정)
- Supabase 대시보드 → Authentication → Sign In / Providers → "Allow new users to sign up" 끄기. 관리자 API의 `auth.admin.createUser`는 이 설정과 무관하게 동작.
- 영향: order-manager의 회원가입 신청도 막힘 — SaaS로 전환하므로 허용. [내 판단]
- 기존 `invite/complete-signup` 화면과 `auth/callback`은 건드리지 않는다 (무해, 비밀번호 변경 화면에서 로직 재사용).

## 7. 오류 처리
- 이메일 중복 → "이미 등록된 이메일입니다"
- 비밀번호 8자 미만 → 저장 전 검증
- createUser 성공 후 brand_users insert 실패 → 생성한 사용자 삭제(롤백) 후 오류 표시
- 관리자 아님 → API 403, 페이지 redirect

## 8. 검증 시나리오
1. 관리자: 헤더에 "회원 관리"가 보이고, 회원 추가(브랜드 아프리모 지정) 성공
2. 새 담당자로 로그인 → 브랜드 목록에 아프리모만 보임, 팔레오 URL 직접 접근 시 데이터 없음
3. 담당자: 아프리모 카테고리 매핑 추가/삭제, 상품 동기화 성공 (예전엔 403)
4. 담당자: `/admin/members` 접근 → `/brands`로 이동, `POST /api/admin/members` 직접 호출 → 403
5. 담당자: "+ 브랜드 추가" 안 보임, `POST /api/brands` → 403
6. 관리자: 담당자 브랜드를 아프리모 → 코코엘로 변경 → 담당자 재로그인 시 코코엘만 보임
7. 관리자: 비밀번호 재설정 후 담당자가 새 비밀번호로 로그인, 본인 비밀번호 변경 동작
8. 관리자: 담당자 삭제 → 로그인 불가, brand_users 행 사라짐. order-manager profiles가 있는 계정(예: ceo@kbh.kr)도 삭제 성공
9. 관리자: 보나데아/시크릿버진/인투메디 대시보드 접근 가능 (057 이후), dami2022는 이 3개 + 아프리모를 담당자로 계속 접근
10. 담당자: anon 키로 brands update 시도 → RLS로 거부
11. 셀프 가입 차단 후 `auth.signUp` 호출 → 실패

## 9. 빌더에게 맡기는 것
- 다이얼로그/표 컴포넌트 구성 (기존 shadcn/ui 사용)
- API 응답 형식 세부, 헬퍼 파일 위치
