// 상품구분 일괄 지정 — 입력 검증과 덮어쓰기 개수 계산 (순수 함수)
export const MAX_BULK_PRODUCTS = 1000

export type BulkCategoryInput = {
  categoryName: string
  products: { productNo: string; productName: string | null }[]
}

export function validateBulkCategoryInput(
  body: unknown
): { ok: true; value: BulkCategoryInput } | { ok: false; error: string } {
  const o = (body ?? {}) as Record<string, unknown>
  const categoryName = typeof o.categoryName === 'string' ? o.categoryName.trim() : ''
  if (!categoryName) return { ok: false, error: '상품구분명을 입력해주세요' }
  if (categoryName.length > 50) return { ok: false, error: '상품구분명은 50자 이내로 입력해주세요' }

  const raw = Array.isArray(o.products) ? o.products : []
  const seen = new Set<string>()
  const products: BulkCategoryInput['products'] = []
  for (const p of raw) {
    const r = (p ?? {}) as Record<string, unknown>
    const productNo = typeof r.productNo === 'string' ? r.productNo.trim() : ''
    if (!productNo || seen.has(productNo)) continue
    seen.add(productNo)
    products.push({ productNo, productName: typeof r.productName === 'string' ? r.productName : null })
  }
  if (products.length === 0) return { ok: false, error: '상품을 선택해주세요' }
  if (products.length > MAX_BULK_PRODUCTS) return { ok: false, error: '한 번에 1000개까지 지정할 수 있습니다' }
  return { ok: true, value: { categoryName, products } }
}

// 선택 상품 중 이미 "다른" 상품구분이 지정돼 있어 바뀌게 될 개수
export function countOverwrites(
  current: Record<string, string>,
  productNos: string[],
  targetName: string
): number {
  const name = targetName.trim()
  return productNos.filter((no) => current[no] !== undefined && current[no] !== name).length
}
