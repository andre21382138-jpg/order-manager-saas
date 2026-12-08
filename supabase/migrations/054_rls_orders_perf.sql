-- 054: orders / order_items RLS 성능 개선
-- 048의 user_has_brand_access(brand_id)는 행마다 호출되어,
-- 구 order-manager 앱의 전체 로드(orders ~4.9만, order_items ~5.5만)에서 statement timeout 발생.
-- 접근 가능한 brand_id 목록을 쿼리당 1회만 계산(initPlan)하는 방식으로 교체. 권한 범위는 동일.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용 완료.

BEGIN;

CREATE OR REPLACE FUNCTION public.user_brand_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM brands WHERE owner_id = auth.uid()
  UNION
  SELECT brand_id FROM brand_users WHERE user_id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION public.user_brand_ids() TO authenticated;

DROP POLICY IF EXISTS orders_access ON orders;
CREATE POLICY orders_access ON orders
  FOR ALL
  USING (brand_id IN (SELECT public.user_brand_ids()))
  WITH CHECK (brand_id IN (SELECT public.user_brand_ids()));

DROP POLICY IF EXISTS order_items_access ON order_items;
CREATE POLICY order_items_access ON order_items
  FOR ALL
  USING (order_id IN (SELECT id FROM orders WHERE brand_id IN (SELECT public.user_brand_ids())))
  WITH CHECK (order_id IN (SELECT id FROM orders WHERE brand_id IN (SELECT public.user_brand_ids())));

COMMIT;
