-- 057: 브랜드 소유자를 관리자(ssakwon)로 통일 — 소유자 = 관리자, 나머지 = 담당자(brand_users)
-- 보나데아/시크릿버진/인투메디의 owner였던 dami2022는 같은 브랜드의 담당자(member)로 유지.
-- 데이터 변경만 (스키마 변경 없음). 설계: docs/superpowers/specs/2026-12-08-member-management-design.md
-- 2026-12-08 Supabase SQL Editor에서 수동 적용 완료 (6개 브랜드 owner = ssakwon 확인).

BEGIN;

INSERT INTO brand_users (brand_id, user_id, role)
SELECT id, '548510d4-1ecf-4da3-9d52-2caabc2cfbe5', 'member'
FROM brands
WHERE owner_id = '548510d4-1ecf-4da3-9d52-2caabc2cfbe5'
ON CONFLICT (brand_id, user_id) DO NOTHING;

UPDATE brands
SET owner_id = '4bfab62c-f8b7-4c07-b170-70485e4a6266'
WHERE owner_id = '548510d4-1ecf-4da3-9d52-2caabc2cfbe5';

COMMIT;
