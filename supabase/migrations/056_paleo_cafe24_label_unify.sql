-- 056: 팔레오 카페24 channel_account '팔레오 자사몰' → '자사몰' 통일
-- order-manager(CRA)는 mall_type='자사몰'로 읽고/쓰는데 SaaS sync는 '팔레오 자사몰'로 upsert →
-- 같은 주문 행(order_no,brand_id)이 두 라벨 사이를 오가며 order-manager 자사몰 화면에서 누락.
-- 아프리모('자사몰')와 동일하게 맞춤.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용 완료 (orders 5578 / catalog_products 515 / visitors 212).

BEGIN;
UPDATE brand_credentials SET channel_account = '자사몰'
  WHERE brand_id = 'fd66b113-548b-44b0-8510-b7f49e302145' AND channel = 'cafe24' AND channel_account = '팔레오 자사몰';
UPDATE orders SET mall_type = '자사몰'
  WHERE brand_id = 'fd66b113-548b-44b0-8510-b7f49e302145' AND mall_type = '팔레오 자사몰';
UPDATE catalog_products SET channel_account = '자사몰'
  WHERE brand_id = 'fd66b113-548b-44b0-8510-b7f49e302145' AND channel_account = '팔레오 자사몰';
UPDATE visitors SET mall_type = '자사몰'
  WHERE brand_id = 'fd66b113-548b-44b0-8510-b7f49e302145' AND mall_type = '팔레오 자사몰';
COMMIT;
