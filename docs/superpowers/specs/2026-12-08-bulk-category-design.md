# 상품정보 — 선택 상품 상품구분 일괄 지정 (짧은 디자인)

- 작성일: 2026-12-08 · 규모: 작은~중간 (API 1개 + 상품정보 탭 UI, DB 스키마 변경 없음)

## 목적
몰마다 같은 상품의 상품명이 달라서, 검색 결과에서 같은 상품을 골라 **하나의 상품구분명으로 묶는다**. 묶은 상품구분은 이후 결산조회의 상품별 판매분석(추후 작업)에 쓴다. (사용자 요청)

## 현재 상태
- `product_categories(brand_id, name UNIQUE)`, `product_category_mappings(brand_id, product_no UNIQUE, category_id, product_name)` — 상품코드당 상품구분 1개, 몰 구분 없음. 몰 간 상품코드 중복 0건(전 브랜드 확인).
- 팔레오: 상품구분 270개 / 지정 798개(7/2 엑셀 업로드). 나머지 ~1,300개 미지정. 타 브랜드 0.
- 기존 상품구분 탭은 cafe24 몰에서만 동작 → 스마트스토어 상품은 지정 수단이 없었음.
- 기존 POST category-mappings는 상품 1개씩.

## 동작
- 상품정보 탭(검색 결과 + 일반 목록) 각 상품에 체크박스, 몰 섹션/표마다 "전체선택", 상품 옆에 **현재 상품구분** 열.
- 선택은 검색어를 바꿔도 유지(여러 번 검색해 모으기) [내 판단]. 하단/상단에 `선택 N개 [상품구분 지정] [선택 해제]`.
- [상품구분 지정] → 다이얼로그: 이름 입력(기존 이름 자동완성), "기존 지정이 바뀌는 상품 N개" 안내, 저장.
- 이름이 있으면 그 상품구분 사용, 없으면 생성. 선택 상품 전부 지정(기존 지정은 덮어씀).
- 저장 후 선택 해제, 현재 상품구분 열·상품구분 탭 데이터 갱신.

## 접근 방식
| | 방식 | 판단 |
|---|---|---|
| **선택(A)** | 새 `POST /api/brands/[brandId]/category-mappings/bulk` — 이름 find-or-create + mappings 한 번에 upsert | 요청 1회, 부분 저장 없음 (사용자 승인) |
| 제외(B) | 기존 1개 지정 API를 선택 수만큼 반복 | 요청 N회, 중간 실패 시 일부만 지정 |

## API 규칙
- 권한: `requireBrandAccess` (관리자·담당자).
- body `{ categoryName: string, products: { productNo: string, productName?: string }[] }`
- 검증: 이름 trim 1~50자, products 1~1000개, productNo 비어있지 않음(중복 제거), **해당 브랜드 catalog_products에 존재하는 상품코드만** 허용.
- 응답 `{ categoryId, categoryName, createdCategory: boolean, count }`.
- GET category-mappings는 1000행 제한을 넘도록 페이지 반복 조회로 보강 [내 판단: 팔레오 798개 → 곧 1000 초과].

## 비목표
- 결산조회 상품별 판매분석(추후), 상품구분 이름 변경/삭제, 상품구분 탭 변경
