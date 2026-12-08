import { describe, it, expect } from 'vitest'
import { summarizeSettlement } from './summarize'
import type { SettlementRow } from '@/lib/queries/reports'

const row = (o: Partial<SettlementRow>): SettlementRow => ({
  categoryId: 'c1', categoryName: '산양유', productNo: '1', productName: 'A', optionValue: null,
  qty: 1, amount: 100, catTotalAmount: 300, catTotalAdCost: 50, isUnmappedAdRow: false, ...o,
})

describe('summarizeSettlement', () => {
  const rows = [
    row({ productName: 'A 280g', qty: 2, amount: 200 }),
    row({ productName: 'B 12통', qty: 1, amount: 100 }),
    row({ categoryId: null, categoryName: '미분류', productName: '당근주스', qty: 3, amount: 90, catTotalAmount: 90, catTotalAdCost: 0 }),
    row({ categoryId: null, categoryName: '⚠️ 미매핑 광고비', productName: '', qty: 0, amount: 0, catTotalAmount: 0, catTotalAdCost: 70, isUnmappedAdRow: true }),
  ]
  it('상품구분별 한 줄 — 수량 합, 총매출·광고비는 상품구분 값, 순서 유지', () => {
    expect(summarizeSettlement(rows, '')).toEqual([
      { key: 'c1', categoryId: 'c1', categoryName: '산양유', qty: 3, totalAmount: 300, adCost: 50, productCount: 2, isUnmappedAdRow: false },
      { key: '__unmapped__', categoryId: null, categoryName: '미분류', qty: 3, totalAmount: 90, adCost: 0, productCount: 1, isUnmappedAdRow: false },
      { key: '__unmapped_ad__', categoryId: null, categoryName: '⚠️ 미매핑 광고비', qty: 0, totalAmount: 0, adCost: 70, productCount: 0, isUnmappedAdRow: true },
    ])
  })
  it('검색: 상품구분명 또는 소속 상품명 일치 시 그 상품구분 줄 (합계는 전체 기준)', () => {
    const r = summarizeSettlement(rows, '12통')
    expect(r.map((x) => x.key)).toEqual(['c1'])
    expect(r[0].qty).toBe(3)
    expect(summarizeSettlement(rows, '미분류').map((x) => x.key)).toEqual(['__unmapped__'])
  })
  it('검색 중엔 미매핑 광고비 줄 숨김', () => {
    expect(summarizeSettlement(rows, '산양').some((x) => x.isUnmappedAdRow)).toBe(false)
  })
})
