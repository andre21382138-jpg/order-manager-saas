-- 063: 스마트스토어 취소 주문 refund_date 채우기 (근사치: 주문일)
-- get_orders_kpis는 매출 = 결제일 기준 합계(취소 포함) − 환불일 기준 취소 금액인데,
-- 스마트스토어 sync가 refund_date를 저장하지 않아 취소 금액이 KPI 매출에서 빠지지 않던 문제.
-- sync-worker는 이후 주문부터 클레임 완료일(cancelCompletedDate 등)을 refund_date로 저장.
-- 기존 데이터는 정확한 취소일이 없어 주문일로 채움 (재동기화 시 실제 취소일로 덮어씀).
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

UPDATE orders o
SET refund_date = o.date
FROM brand_credentials bc
WHERE bc.brand_id = o.brand_id
  AND bc.channel = 'smartstore'
  AND bc.channel_account = o.mall_type
  AND o.is_cancelled = true
  AND o.refund_date IS NULL;
