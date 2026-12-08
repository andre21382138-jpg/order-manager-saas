-- 066: 매출 기준 (A) 통일 — 실제 결제금액 = 고객이 낸 돈 (결제금액 + 네이버페이), 쇼핑몰 적립금·예치금은 할인
-- 1) 카페24 주문 중 total_amount에 적립금·예치금이 포함된 행(SaaS sync 저장분)만 제외하도록 재계산.
--    payment_amount가 0인 2~5월 옛 주문(칸 추가 전 저장분)은 건드리지 않음.
-- 2) get_daily_orders(7인자): 기본 = total_amount (KPI 실제 결제금액과 같은 기준),
--    p_include_points / p_include_credits 체크 시 적립금·예치금 추가. p_include_naver는 호환용(무시 — 네이버페이는 항상 포함).
-- 기존 get_daily_orders 정의는 2026-12-08 pg_get_functiondef로 확인 (레포 미기록, DB 직접 수정분).
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

BEGIN;

UPDATE orders o
SET total_amount = COALESCE(o.payment_amount, 0) + COALESCE(o.naver_amount, 0)
FROM brand_credentials bc
WHERE bc.brand_id = o.brand_id
  AND bc.channel = 'cafe24'
  AND bc.channel_account = o.mall_type
  AND o.order_status IS DISTINCT FROM 'PARTIAL_REFUND'
  AND (COALESCE(o.points_amount, 0) > 0 OR COALESCE(o.credits_amount, 0) > 0)
  AND o.total_amount = COALESCE(o.payment_amount, 0) + COALESCE(o.points_amount, 0)
                       + COALESCE(o.credits_amount, 0) + COALESCE(o.naver_amount, 0);

CREATE OR REPLACE FUNCTION public.get_daily_orders(p_brand_id uuid, p_mall text, p_from date, p_to date, p_include_points boolean DEFAULT true, p_include_credits boolean DEFAULT true, p_include_naver boolean DEFAULT true)
 RETURNS TABLE(date date, revenue numeric, order_count bigint)
 LANGUAGE sql
 STABLE
AS $function$
  SELECT
    COALESCE(payment_date, date),
    COALESCE(SUM(
      COALESCE(total_amount, 0)
      + CASE WHEN p_include_points THEN COALESCE(points_amount, 0) ELSE 0 END
      + CASE WHEN p_include_credits THEN COALESCE(credits_amount, 0) ELSE 0 END
    ), 0),
    COUNT(*)
  FROM orders
  WHERE brand_id = p_brand_id
    AND COALESCE(payment_date, date) BETWEEN p_from AND p_to
    AND is_cancelled = false
    AND order_status IS DISTINCT FROM 'PENDING'
    AND (p_mall = 'all' OR mall_type = p_mall)
  GROUP BY COALESCE(payment_date, date)
  ORDER BY COALESCE(payment_date, date);
$function$;

COMMIT;
