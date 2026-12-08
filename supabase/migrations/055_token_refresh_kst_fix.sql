-- 055: cafe24 token_refresh 시간대 버그 수정
-- cafe24는 expires_at을 오프셋 없는 KST 문자열('2026-12-08T11:40:18.000')로 반환하는데,
-- 014는 이를 ::timestamptz(UTC 해석)로 비교해 만료를 9시간 늦게 인식 →
-- 갱신이 ~10.5시간 주기로만 일어나고 그 사이 ~8.5시간 orders sync가 401 실패.
-- 오프셋 없는 값은 Asia/Seoul로 해석하도록 변경.
-- 2026-12-08 Supabase SQL Editor에서 수동 적용 완료 (jobid 9).

SELECT cron.unschedule('enqueue_token_refresh');

SELECT cron.schedule(
  'enqueue_token_refresh',
  '*/5 * * * *',
  $$
  INSERT INTO sync_jobs (brand_id, credential_id, channel, job_type, scheduled_at)
  SELECT bc.brand_id, bc.id, bc.channel, 'token_refresh', now()
  FROM brand_credentials bc
  WHERE bc.channel = 'cafe24'
    AND bc.status = 'active'
    AND (
      bc.metadata->>'expires_at' IS NULL
      OR (CASE
            WHEN bc.metadata->>'expires_at' ~ '(Z|[+-][0-9]{2}:?[0-9]{2})$'
              THEN (bc.metadata->>'expires_at')::timestamptz
            ELSE ((bc.metadata->>'expires_at')::timestamp AT TIME ZONE 'Asia/Seoul')
          END) < now() + interval '30 minutes'
    )
  $$
);
