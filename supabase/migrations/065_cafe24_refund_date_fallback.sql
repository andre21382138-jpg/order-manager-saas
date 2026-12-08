-- 065: 카페24 취소 주문 중 refund_date가 비어 있는 행 채우기 (결제일 기준)
-- 일부 카페24 취소 건은 item.refund_date/return_confirmed_date/cancel_date가 모두 없어 refund_date NULL →
-- get_orders_kpis가 환불일 기준으로 차감하므로 KPI 매출에서 영영 빠지지 않던 문제 (팔레오 자사몰 12/2 2건 286,000원 등).
-- sync-worker도 같은 fallback 적용.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

UPDATE orders o
SET refund_date = COALESCE(o.payment_date, o.date)
FROM brand_credentials bc
WHERE bc.brand_id = o.brand_id
  AND bc.channel = 'cafe24'
  AND bc.channel_account = o.mall_type
  AND o.is_cancelled = true
  AND o.refund_date IS NULL;
