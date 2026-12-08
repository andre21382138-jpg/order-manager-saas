import { describe, it, expect } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { normalizeInflowPath } = require('./inflow.js')

describe('normalizeInflowPath', () => {
  it('앞뒤 공백 제거', () => {
    expect(normalizeInflowPath('  네이버쇼핑 외  ')).toBe('네이버쇼핑 외')
    expect(normalizeInflowPath('광고>쇼핑검색광고>쇼핑몰상품형')).toBe('광고>쇼핑검색광고>쇼핑몰상품형')
  })
  it('없거나 빈 값은 null', () => {
    expect(normalizeInflowPath(undefined)).toBeNull()
    expect(normalizeInflowPath(null)).toBeNull()
    expect(normalizeInflowPath('   ')).toBeNull()
  })
})
