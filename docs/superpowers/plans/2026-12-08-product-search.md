# 상품정보 전체 몰 검색 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** 상품정보 탭에 검색창을 두고, 검색어가 있으면 모든 몰의 결과를 몰별로 이어서 보여 준다.
**Architecture:** 순수 함수(`lib/products/search.ts`)로 필터·그룹핑, `ProductInfoTab`이 `stores`를 받아 검색 시 전 몰 catalog를 SWR로 로드.
**Tech Stack:** Next.js 16 client component, SWR, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-08-product-search-design.md`

## Global Constraints
- 매칭: 상품명 또는 상품코드 포함, trim, 대소문자 무시. 빈 검색어 → 검색 모드 아님.
- 몰 순서 = `stores` 배열 순서(서버에서 channel, channel_account 정렬).
- 문구: 섹션 `■ {몰} ({N}개)`, 0건 `검색 결과 없음`, placeholder `상품명 / 코드 검색 (전체 몰)`.

## Review Focus
1. 검색어에 앞뒤 공백만 있음 → 검색 모드 아님 (Task 1 테스트)
2. 한 몰 catalog 로드 실패 → 다른 몰 결과는 표시, 실패 몰은 "불러오기 실패" (Task 2 구현)
3. 상품명 null/빈 값 → 오류 없이 코드로만 매칭 (Task 1 테스트)

### Task 1: 검색 순수 함수
**Files:** Create `lib/products/search.ts`, `lib/products/search.test.ts`
**Produces:**
- `normalizeQuery(q: string): string` — trim + toLowerCase
- `matchProduct(row: { productName: string | null; productNo: string }, nq: string): boolean`
- `groupSearchResults<T extends { productName: string | null; productNo: string }>(malls: string[], catalogs: Record<string, T[] | undefined>, query: string): { mall: string; rows: T[] }[]` — 빈 검색어면 `[]`
- [ ] 실패 테스트 작성 → `npm test` FAIL → 구현 → PASS → 커밋

### Task 2: 상품정보 탭 검색 UI
**Files:** Modify `components/products/product-info-tab.tsx` (prop `stores: Store[]` 추가, 검색창, 검색 모드 렌더, 표 행을 내부 `ProductRows` 컴포넌트로 분리), `components/products/products-client.tsx` (stores 전달)
- SWR key `['catalog-products-all', brandId, malls.join('|')]`, 검색어 있을 때만 로드, 몰별 `Promise.allSettled`.
- [ ] `npx tsc --noEmit`, `npx eslint`, `npm run build` 통과 → 커밋
