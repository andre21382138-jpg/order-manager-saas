import type { SettlementRow } from '@/lib/queries/reports'

export type CategorySummary = {
  key: string
  categoryId: string | null
  categoryName: string
  qty: number
  totalAmount: number
  adCost: number
  productCount: number
  isUnmappedAdRow: boolean
}

// 결산 행(상품·옵션 단위)을 상품구분 한 줄씩으로 묶는다. RPC 정렬 순서 유지.
// 검색어가 있으면 상품구분명 또는 소속 상품명/옵션이 일치하는 상품구분만 (합계는 상품구분 전체 기준).
export function summarizeSettlement(rows: SettlementRow[], query: string): CategorySummary[] {
  const q = query.trim().toLowerCase()
  const order: string[] = []
  const byKey = new Map<string, CategorySummary & { matched: boolean }>()

  for (const r of rows) {
    const key = r.isUnmappedAdRow ? '__unmapped_ad__' : (r.categoryId ?? '__unmapped__')
    let s = byKey.get(key)
    if (!s) {
      s = {
        key,
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        qty: 0,
        totalAmount: r.catTotalAmount,
        adCost: r.catTotalAdCost,
        productCount: 0,
        isUnmappedAdRow: r.isUnmappedAdRow,
        matched: !q || r.categoryName.toLowerCase().includes(q),
      }
      byKey.set(key, s)
      order.push(key)
    }
    if (!r.isUnmappedAdRow) {
      s.qty += r.qty
      s.productCount += 1
      if (q && !s.matched) {
        s.matched =
          r.productName.toLowerCase().includes(q) || (r.optionValue ?? '').toLowerCase().includes(q)
      }
    }
  }

  return order
    .map((k) => byKey.get(k)!)
    .filter((s) => (q ? s.matched && !s.isUnmappedAdRow : true))
    .map((s) => ({
      key: s.key,
      categoryId: s.categoryId,
      categoryName: s.categoryName,
      qty: s.qty,
      totalAmount: s.totalAmount,
      adCost: s.adCost,
      productCount: s.productCount,
      isUnmappedAdRow: s.isUnmappedAdRow,
    }))
}
