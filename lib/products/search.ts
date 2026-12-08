// 상품설정 > 상품정보 검색 — 상품명 또는 상품코드 부분 일치 (대소문자 무시)
type Searchable = { productName: string | null; productNo: string }

export function normalizeQuery(q: string): string {
  return q.trim().toLowerCase()
}

export function matchProduct(row: Searchable, nq: string): boolean {
  return (row.productName ?? '').toLowerCase().includes(nq) || row.productNo.toLowerCase().includes(nq)
}

// 몰 순서대로 상품을 묶는다. 0건 몰도 포함(빠뜨린 게 아님을 보여 주기 위해).
// 빈 검색어면 몰별 전체 목록.
export function groupSearchResults<T extends Searchable>(
  malls: string[],
  catalogs: Record<string, T[] | undefined>,
  query: string
): { mall: string; rows: T[] }[] {
  const nq = normalizeQuery(query)
  return malls.map((mall) => {
    const rows = catalogs[mall] ?? []
    return { mall, rows: nq ? rows.filter((r) => matchProduct(r, nq)) : rows }
  })
}
