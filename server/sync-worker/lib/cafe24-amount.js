// 카페24 주문 금액 — 매출 기준 (A): 고객이 실제로 낸 돈 = 결제금액(카드·무통장·선불금) + 네이버페이 결제분
// 쇼핑몰 적립금·예치금은 할인으로 보아 제외 (KPI: 총 주문금액 − 적립금 및 기타할인 = 실제 결제금액)

// 네이버페이(NCHECKOUT) 주문에서 네이버 포인트/머니로 결제된 금액
function naverPayAmount(order, originalAmount, rawPayment, isCancelled) {
  if (isCancelled || order?.order_place_id !== 'NCHECKOUT') return 0
  if (order.naver_point !== undefined && order.naver_point !== null && order.naver_point !== '') {
    return Number(order.naver_point) || 0
  }
  return Math.max(0, originalAmount - rawPayment)
}

function customerPaidAmount({ rawPayment, naverPay }) {
  return rawPayment + naverPay
}

module.exports = { naverPayAmount, customerPaidAmount }
