// 스마트스토어 주문 유입경로 — 주문 단위로 첫 번째 유효 값 사용, 빈 값은 null (화면에서 '확인불가')
function normalizeInflowPath(v) {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  return s === '' ? null : s
}

module.exports = { normalizeInflowPath }
