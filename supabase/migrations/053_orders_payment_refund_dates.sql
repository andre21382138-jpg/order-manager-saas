-- 카페24 admin의 '일별 매출내역'은 결제완료일/환불완료일 기준으로 집계.
-- orders에 payment_date, refund_date 컬럼을 추가해 우리 앱도 동일 방식 aggregation 가능하게 함.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_date date;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_date date;

-- payment_date 인덱스 (aggregation용)
CREATE INDEX IF NOT EXISTS idx_orders_brand_payment_date
  ON orders(brand_id, payment_date)
  WHERE payment_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_brand_refund_date
  ON orders(brand_id, refund_date)
  WHERE refund_date IS NOT NULL;
