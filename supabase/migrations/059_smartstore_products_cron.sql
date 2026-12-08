-- 059: 스마트스토어 상품 목록 매일 자동 동기화 (cafe24는 011에서 03:00 UTC)
-- 7/2 이후 스마트스토어 catalog가 갱신되지 않아 신규 상품이 목록에서 빠지고 상품구분 연결이 안 되던 문제.
-- 03:10 UTC = 12:10 KST. 2026-12-08 Supabase SQL Editor에서 수동 적용 완료 (jobid 10).

SELECT cron.schedule(
  'enqueue_smartstore_products',
  '10 3 * * *',
  $$
  INSERT INTO sync_jobs (brand_id, credential_id, channel, job_type, scheduled_at)
  SELECT brand_id, id, channel, 'products', now()
  FROM brand_credentials
  WHERE channel = 'smartstore' AND status = 'active'
  $$
);
