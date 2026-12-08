// 스마트스토어 취소·반품·교환 완료일 → 주문 refund_date (KPI는 환불일 기준으로 취소 금액을 차감)
// 네이버 날짜는 '2026-12-01T12:21:16.508+09:00'(KST) 형식이라 앞 10자리가 KST 날짜
function ymd(v) {
  return typeof v === 'string' && v.length >= 10 ? v.slice(0, 10) : null
}

function pickClaimDate(content) {
  const cur = content?.currentClaim ?? {}
  const done = Array.isArray(content?.completedClaims) ? content.completedClaims : []
  const candidates = [
    cur.cancel?.cancelCompletedDate,
    cur.return?.returnCompletedDate,
    cur.exchange?.exchangeCompletedDate,
    ...done.map((c) => c?.claimCompleteOperationDate),
    cur.cancel?.claimRequestDate,
    cur.return?.claimRequestDate,
    cur.exchange?.claimRequestDate,
    ...done.map((c) => c?.claimRequestDate),
  ]
  for (const c of candidates) {
    const d = ymd(c)
    if (d) return d
  }
  return null
}

module.exports = { pickClaimDate }
