import { describe, it, expect } from 'vitest'
import { validateBulkCategoryInput, countOverwrites } from './bulk-category'

describe('validateBulkCategoryInput', () => {
  it('정상: 이름 trim, 상품코드 중복 제거', () => {
    expect(validateBulkCategoryInput({ categoryName: ' 산양유_고칼슘 ', products: [{ productNo: '1', productName: 'A' }, { productNo: '1', productName: 'A' }, { productNo: ' 2 ' }] }))
      .toEqual({ ok: true, value: { categoryName: '산양유_고칼슘', products: [{ productNo: '1', productName: 'A' }, { productNo: '2', productName: null }] } })
  })
  it('이름 없음', () => {
    expect(validateBulkCategoryInput({ categoryName: '  ', products: [{ productNo: '1' }] })).toEqual({ ok: false, error: '상품구분명을 입력해주세요' })
  })
  it('이름 50자 초과', () => {
    expect(validateBulkCategoryInput({ categoryName: 'a'.repeat(51), products: [{ productNo: '1' }] })).toEqual({ ok: false, error: '상품구분명은 50자 이내로 입력해주세요' })
  })
  it('상품 없음 / 빈 코드만', () => {
    expect(validateBulkCategoryInput({ categoryName: 'x', products: [] })).toEqual({ ok: false, error: '상품을 선택해주세요' })
    expect(validateBulkCategoryInput({ categoryName: 'x', products: [{ productNo: ' ' }] })).toEqual({ ok: false, error: '상품을 선택해주세요' })
    expect(validateBulkCategoryInput({ categoryName: 'x' })).toEqual({ ok: false, error: '상품을 선택해주세요' })
  })
  it('1000개 초과', () => {
    const products = Array.from({ length: 1001 }, (_, i) => ({ productNo: String(i) }))
    expect(validateBulkCategoryInput({ categoryName: 'x', products })).toEqual({ ok: false, error: '한 번에 1000개까지 지정할 수 있습니다' })
  })
})

describe('countOverwrites', () => {
  it('다른 이름으로 지정된 것만 센다', () => {
    const current = { '1': '산양유_고단백', '2': '산양유_고칼슘', '3': '산양유_고칼슘' }
    expect(countOverwrites(current, ['1', '2', '4'], '산양유_고칼슘')).toBe(1)
  })
})
