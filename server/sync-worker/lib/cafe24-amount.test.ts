import { describe, it, expect } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { naverPayAmount, customerPaidAmount } = require('./cafe24-amount.js')

describe('naverPayAmount — 카페24 네이버페이 주문의 네이버 결제분', () => {
  it('naver_point 값이 있으면 그대로 (0 포함)', () => {
    expect(naverPayAmount({ order_place_id: 'NCHECKOUT', naver_point: '9579.00' }, 49000, 39421, false)).toBe(9579)
    expect(naverPayAmount({ order_place_id: 'NCHECKOUT', naver_point: '0.00' }, 13900, 16900, false)).toBe(0)
  })
  it('naver_point가 없을 때만 판매가 − 결제금액으로 추정', () => {
    expect(naverPayAmount({ order_place_id: 'NCHECKOUT' }, 36000, 0, false)).toBe(36000)
  })
  it('네이버페이가 아니거나 취소면 0', () => {
    expect(naverPayAmount({ order_place_id: 'self', naver_point: '100' }, 1000, 900, false)).toBe(0)
    expect(naverPayAmount({ order_place_id: 'NCHECKOUT', naver_point: '100' }, 1000, 900, true)).toBe(0)
  })
})

describe('customerPaidAmount — (A) 고객이 낸 돈 = 결제금액 + 네이버페이 (적립금·예치금 제외)', () => {
  it('적립금은 빼고 네이버페이는 더함', () => {
    expect(customerPaidAmount({ rawPayment: 37900, naverPay: 0 })).toBe(37900)
    expect(customerPaidAmount({ rawPayment: 39421, naverPay: 9579 })).toBe(49000)
  })
})
