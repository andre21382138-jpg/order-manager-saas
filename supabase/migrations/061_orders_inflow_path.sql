-- 061: 스마트스토어 주문 유입경로 (커머스API productOrder.inflowPath, 주문 단위 첫 유효 값)
-- 매출조회 스마트스토어 몰 선택 시 '유입경로별 매출 Top 10' 용. 값 없음 → '확인불가'.
-- 매출/건수 기준: 취소·결제대기(PENDING) 제외. 비중은 전체 유입경로 매출 대비.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS inflow_path text NULL;

CREATE OR REPLACE FUNCTION public.get_inflow_ranking(
  p_brand_id uuid,
  p_mall text,
  p_from date,
  p_to date,
  p_limit int DEFAULT 10
)
RETURNS TABLE (
  inflow_path text,
  order_count bigint,
  revenue numeric,
  total_revenue numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    COALESCE(NULLIF(TRIM(o.inflow_path), ''), '확인불가') AS inflow_path,
    COUNT(*)::bigint AS order_count,
    COALESCE(SUM(o.total_amount), 0) AS revenue,
    SUM(COALESCE(SUM(o.total_amount), 0)) OVER () AS total_revenue
  FROM orders o
  WHERE o.brand_id = p_brand_id
    AND (p_mall = 'all' OR o.mall_type = p_mall)
    AND o.date >= p_from AND o.date <= p_to
    AND o.is_cancelled = false
    AND o.order_status IS DISTINCT FROM 'PENDING'
  GROUP BY 1
  ORDER BY revenue DESC
  LIMIT p_limit;
$$;

GRANT EXECUTE ON FUNCTION public.get_inflow_ranking(uuid, text, date, date, int) TO authenticated;
