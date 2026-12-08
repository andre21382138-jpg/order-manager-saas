import { describe, it, expect } from 'vitest'
import { prevMonthRange } from './prev-month-range'

const r = (from: string, to: string) => prevMonthRange({ from, to })

describe('prevMonthRange — 전월 동기간', () => {
  it('일반: 일자 그대로 한 달 전', () => {
    expect(r('2026-12-01', '2026-12-07')).toEqual({ from: '2026-11-01', to: '2026-11-07' })
  })
  it('종료일이 말일이면 전월 말일까지 (한 달 전체 비교)', () => {
    expect(r('2026-11-01', '2026-11-30')).toEqual({ from: '2026-10-01', to: '2026-10-31' })
    expect(r('2026-12-01', '2026-12-31')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(r('2027-03-01', '2027-03-31')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(r('2028-03-01', '2028-03-31')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
  it('전월에 없는 날짜는 전월 말일로 맞춤 (넘침 방지)', () => {
    expect(r('2027-03-15', '2027-03-30')).toEqual({ from: '2027-02-15', to: '2027-02-28' })
    expect(r('2026-05-31', '2026-06-02')).toEqual({ from: '2026-04-30', to: '2026-05-02' })
  })
  it('연도 넘김', () => {
    expect(r('2027-01-01', '2027-01-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })
})
