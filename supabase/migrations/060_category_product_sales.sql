-- 060: 결산조회 상품구분 팝업 — 몰·상품명·옵션별 판매수량/매출액
-- get_settlement_report(044)의 product_lines와 같은 조건(취소 제외, 상품코드로 상품구분 매핑)에 몰(mall_type)만 추가.
-- p_category_id NULL = 미분류. 기존 결산 함수는 변경하지 않음.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

CREATE OR REPLACE FUNCTION public.get_category_product_sales(
  p_brand_id uuid,
  p_mall text,
  p_from date,
  p_to date,
  p_category_id uuid
)
RETURNS TABLE (
  mall_type text,
  product_no text,
  product_name text,
  option_value text,
  qty bigint,
  amount numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    o.mall_type,
    oi.product_no,
    oi.product_name,
    oi.option_value,
    SUM(oi.qty)::bigint AS qty,
    SUM(oi.amount) AS amount
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  LEFT JOIN product_category_mappings pcm
    ON pcm.brand_id = p_brand_id AND pcm.product_no = oi.product_no
  WHERE o.brand_id = p_brand_id
    AND (p_mall = 'all' OR o.mall_type = p_mall)
    AND o.date >= p_from AND o.date <= p_to
    AND o.is_cancelled = false
    AND pcm.category_id IS NOT DISTINCT FROM p_category_id
  GROUP BY o.mall_type, oi.product_no, oi.product_name, oi.option_value
  ORDER BY SUM(oi.amount) DESC, o.mall_type, oi.product_name;
$$;

GRANT EXECUTE ON FUNCTION public.get_category_product_sales(uuid, text, date, date, uuid) TO authenticated;
