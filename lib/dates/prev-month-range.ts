// 전월 동기간 — 시작·종료일을 한 달 전으로. 전월에 없는 날짜(예: 2/31)는 전월 말일로 맞추고,
// 종료일이 그 달 말일이면 전월 말일까지 (한 달 전체 비교 시 날짜 누락 방지)
export type YmdRange = { from: string; to: string }

function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate() // m: 1~12
}

function shiftOneMonthBack(ymd: string, endAware: boolean): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const py = m === 1 ? y - 1 : y
  const pm = m === 1 ? 12 : m - 1
  const pLast = lastDayOfMonth(py, pm)
  const day = endAware && d === lastDayOfMonth(y, m) ? pLast : Math.min(d, pLast)
  return `${py}-${String(pm).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function prevMonthRange(range: YmdRange): YmdRange {
  return { from: shiftOneMonthBack(range.from, false), to: shiftOneMonthBack(range.to, true) }
}
