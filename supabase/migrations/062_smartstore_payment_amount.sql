-- 062: 스마트스토어 주문 payment_amount/payment_date 채우기
-- 일별 매출(get_daily_orders)이 payment_amount 기준인데 스마트스토어 sync가 이 칸을 채우지 않아 0으로 표시되던 문제.
-- sync-worker도 이후 주문부터 payment_amount = total_amount, payment_date = date로 저장 (09f9a89 이후 커밋).
-- 2026-12-08 Supabase SQL Editor에서 수동 적용.

UPDATE orders o
SET payment_amount = o.total_amount,
    payment_date = COALESCE(o.payment_date, o.date)
FROM brand_credentials bc
WHERE bc.brand_id = o.brand_id
  AND bc.channel = 'smartstore'
  AND bc.channel_account = o.mall_type
  AND COALESCE(o.payment_amount, 0) = 0;
