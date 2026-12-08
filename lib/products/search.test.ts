import { describe, it, expect } from 'vitest'
import { normalizeQuery, matchProduct, groupSearchResults, applyViewFilters } from './search'

const p = (productNo: string, productName: string | null) => ({ productNo, productName })

describe('normalizeQuery', () => {
  it('trim + 소문자', () => {
    expect(normalizeQuery('  ABC 산양유 ')).toBe('abc 산양유')
  })
})

describe('matchProduct', () => {
  it('상품명 부분 일치', () => {
    expect(matchProduct(p('P1', '팔레오 고칼슘 산양유 프로틴'), '산양유')).toBe(true)
    expect(matchProduct(p('P1', '당근주스'), '산양유')).toBe(false)
  })
  it('상품코드 일치, 대소문자 무시', () => {
    expect(matchProduct(p('ABC123', '당근주스'), 'abc1')).toBe(true)
  })
  it('상품명 null이어도 오류 없음', () => {
    expect(matchProduct(p('P9', null), '산양유')).toBe(false)
    expect(matchProduct(p('P9', null), 'p9')).toBe(true)
  })
})

describe('groupSearchResults', () => {
  const catalogs = {
    자사몰: [p('1', '산양유 프로틴'), p('2', '당근주스')],
    도깨비나라: [p('3', '산양유 프로틴 X 12통')],
    브랜드스토어: [p('4', '아보카도오일')],
  }
  it('몰 순서대로, 0건 몰 포함', () => {
    expect(groupSearchResults(['자사몰', '도깨비나라', '브랜드스토어'], catalogs, ' 산양유 ')).toEqual([
      { mall: '자사몰', rows: [p('1', '산양유 프로틴')] },
      { mall: '도깨비나라', rows: [p('3', '산양유 프로틴 X 12통')] },
      { mall: '브랜드스토어', rows: [] },
    ])
  })
  it('빈/공백 검색어면 몰별 전체 목록', () => {
    expect(groupSearchResults(['자사몰', '브랜드스토어'], catalogs, '   ')).toEqual([
      { mall: '자사몰', rows: catalogs['자사몰'] },
      { mall: '브랜드스토어', rows: catalogs['브랜드스토어'] },
    ])
  })
  it('catalog 미로딩 몰은 빈 결과', () => {
    expect(groupSearchResults(['없는몰'], catalogs, '산양유')).toEqual([{ mall: '없는몰', rows: [] }])
  })
})

describe('applyViewFilters', () => {
  const groups = [
    { mall: '자사몰', rows: [p('1', '산양유'), p('2', '당근')] },
    { mall: '도깨비나라', rows: [p('3', '산양유 12통')] },
  ]
  const current = { '1': '산양유_고칼슘' }
  it('전체 + 미지정 꺼짐 → 그대로', () => {
    expect(applyViewFilters(groups, { mall: 'all', unmappedOnly: false, currentByProductNo: current })).toEqual(groups)
  })
  it('몰 하나만', () => {
    expect(applyViewFilters(groups, { mall: '도깨비나라', unmappedOnly: false, currentByProductNo: current })).toEqual([groups[1]])
  })
  it('미지정만 — 상품구분 있는 상품 제외', () => {
    expect(applyViewFilters(groups, { mall: 'all', unmappedOnly: true, currentByProductNo: current })).toEqual([
      { mall: '자사몰', rows: [p('2', '당근')] },
      { mall: '도깨비나라', rows: [p('3', '산양유 12통')] },
    ])
  })
  it('몰 + 미지정 함께', () => {
    expect(applyViewFilters(groups, { mall: '자사몰', unmappedOnly: true, currentByProductNo: current })).toEqual([
      { mall: '자사몰', rows: [p('2', '당근')] },
    ])
  })
})
