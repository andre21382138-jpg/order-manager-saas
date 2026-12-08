# 상품구분 일괄 지정 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** 상품정보 탭에서 상품을 체크해 상품구분명을 한 번에 지정한다.
**Spec:** `docs/superpowers/specs/2026-12-08-bulk-category-design.md`

## Global Constraints
- 이름 1~50자(trim), 상품 1~1000개. 오류 문구: `상품구분명을 입력해주세요`, `상품구분명은 50자 이내로 입력해주세요`, `상품을 선택해주세요`, `한 번에 1000개까지 지정할 수 있습니다`, `이 브랜드에 없는 상품이 포함되어 있습니다`.
- 권한 `requireBrandAccess`. DB 스키마 변경 없음.

## Review Focus
1. 이름 앞뒤 공백/대소문자만 다른 기존 이름 → trim 후 정확히 같은 이름이면 재사용(대소문자는 구분: DB UNIQUE와 동일)
2. 다른 브랜드 상품코드 섞어 보내기 → 400
3. 동시에 같은 새 이름 생성 → upsert(onConflict brand_id,name)로 중복 생성 없음
4. 매핑 1000개 초과 브랜드 → 현재 상품구분 표시 누락 없음

### Task 1: 순수 검증·집계 함수 (`lib/products/bulk-category.ts` + test)
- `validateBulkCategoryInput(body: unknown): { ok: true; value: { categoryName: string; products: { productNo: string; productName: string | null }[] } } | { ok: false; error: string }`
- `countOverwrites(current: Record<string, string>, productNos: string[], targetName: string): number` — 현재 다른 이름으로 지정된 수

### Task 2: bulk API + GET 페이지 보강
- `app/api/brands/[brandId]/category-mappings/bulk/route.ts` (POST), GET 반복 조회. tsc/build.

### Task 3: 상품정보 탭 UI
- 체크박스·전체선택·현재 상품구분 열·선택 바·지정 다이얼로그(datalist). SWR `['category-mappings-all', brandId]`; 저장 후 이 키와 `['mappings-summary', brandId]`, `['mapped', …]`, `['unmapped', …]` 갱신.
