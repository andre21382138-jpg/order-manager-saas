import { describe, it, expect } from 'vitest'
import { inflowFromRows } from './inflow'

describe('inflowFromRows', () => {
  it('숫자 변환 + 비중(전체 유입경로 매출 대비)', () => {
    expect(
      inflowFromRows([
        { inflow_path: '광고>쇼핑검색광고>쇼핑몰상품형', order_count: 74, revenue: '4067000', total_revenue: '10000000' },
        { inflow_path: '확인불가', order_count: '3', revenue: 1000000, total_revenue: '10000000' },
      ])
    ).toEqual([
      { inflowPath: '광고>쇼핑검색광고>쇼핑몰상품형', orderCount: 74, revenue: 4067000, share: 40.67 },
      { inflowPath: '확인불가', orderCount: 3, revenue: 1000000, share: 10 },
    ])
  })
  it('전체 매출 0이면 비중 0, 빈 결과는 []', () => {
    expect(inflowFromRows([{ inflow_path: '확인불가', order_count: 1, revenue: 0, total_revenue: 0 }])[0].share).toBe(0)
    expect(inflowFromRows(null)).toEqual([])
  })
})
