-- 064: get_orders_kpis — 총 주문금액·할인도 환불분 차감 (총 주문금액 − 할인 = 실제 결제금액 항상 성립)
-- 기존(DB 직접 수정, 레포 미기록) 정의를 2026-12-08 pg_get_functiondef로 확인 후 두 컬럼만 변경:
--   product_price_total = 결제 주문 판매가 − 환불 주문 판매가   (기존: 결제 주문 판매가)
--   discount_total      = 결제 주문 할인 − 환불 주문 할인       (기존: 결제 주문 할인)
--   final_revenue 및 건수 컬럼은 기존과 동일.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

CREATE OR REPLACE FUNCTION public.get_orders_kpis(p_brand_id uuid, p_mall text, p_from date, p_to date)
 RETURNS TABLE(product_price_total numeric, discount_total numeric, final_revenue numeric, order_count bigint, refund_amount numeric, new_count bigint, member_count bigint, guest_count bigint, member_new_count bigint, member_repeat_count bigint)
 LANGUAGE sql
 STABLE
AS $function$
  WITH src AS (
    SELECT total_amount, original_amount, is_cancelled, is_new, member_id, order_status,
           COALESCE(payment_date, date) AS pay_dt, refund_date AS ref_dt
    FROM orders
    WHERE brand_id = p_brand_id
      AND (p_mall = 'all' OR mall_type = p_mall)
      AND (
        (COALESCE(payment_date, date) BETWEEN p_from AND p_to)
        OR (refund_date BETWEEN p_from AND p_to)
      )
  ),
  paid AS (
    SELECT COALESCE(SUM(original_amount), 0) AS prod, COALESCE(SUM(total_amount), 0) AS total
    FROM src
    WHERE pay_dt BETWEEN p_from AND p_to AND order_status IS DISTINCT FROM 'PENDING'
  ),
  refunded AS (
    SELECT COALESCE(SUM(total_amount), 0) AS refund, COALESCE(SUM(original_amount), 0) AS refund_prod
    FROM src
    WHERE ref_dt BETWEEN p_from AND p_to AND is_cancelled
  )
  SELECT
    paid.prod - refunded.refund_prod,
    (paid.prod - paid.total) - (refunded.refund_prod - refunded.refund),
    paid.total - refunded.refund,
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND order_status IS DISTINCT FROM 'PENDING'),
    refunded.refund,
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND is_new AND order_status IS DISTINCT FROM 'PENDING'),
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND member_id IS NOT NULL AND order_status IS DISTINCT FROM 'PENDING'),
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND member_id IS NULL AND order_status IS DISTINCT FROM 'PENDING'),
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND member_id IS NOT NULL AND is_new AND order_status IS DISTINCT FROM 'PENDING'),
    (SELECT COUNT(*) FROM src WHERE pay_dt BETWEEN p_from AND p_to AND NOT is_cancelled AND member_id IS NOT NULL AND NOT is_new AND order_status IS DISTINCT FROM 'PENDING')
  FROM paid, refunded;
$function$;
