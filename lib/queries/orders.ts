import type { SupabaseClient } from '@supabase/supabase-js'

export type DateRange = { from: string; to: string }

export type OrderKpis = {
  productPriceTotal: number   // 총 주문금액 (상품 판매가 합)
  discountTotal: number       // 적립금 및 기타할인
  finalRevenue: number        // 실제 결제금액 (최종매출)
  orderCount: number
  refundAmount: number
  avgOrderValue: number | null
  visits: number | null
  conversionRate: number | null
  newOrderRate: number | null
  memberCount: number
  guestCount: number
  memberNewCount: number
  memberRepeatCount: number
  // Legacy alias (existing UI components may still reference)
  totalRevenue: number
}

export type DailyRow = {
  date: string
  revenue: number
  orderCount: number
  avgOrderValue: number | null
}

export type ProductRow = {
  product_name: string
  qty: number
  amount: number
  share: number
}

export type VisitorDailyPoint = { date: string; visits: number }
export type VisitorRow = {
  totalVisits: number
  uniqueVisits: number
  daily: VisitorDailyPoint[]
}

export type TrafficRow = {
  domain: string
  visits: number
  share: number
}

export type OrderLineRow = {
  orderDate: string
  orderNo: string
  mallType: string
  categoryName: string
  productNo: string | null
  productName: string
  optionValue: string | null
  qty: number
  amount: number
}

function toNum(v: number | string | null | undefined): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') return Number(v) || 0
  return 0
}

// 일별 매출 기본: 적립금·예치금·네이버포인트 미포함 → KPI 실제 결제금액과 같은 기준
export const DEFAULT_DAILY_INCLUSION = { points: false, credits: false, naver: false } as const

export type DailyRevenueInclusion = {
  points: boolean
  credits: boolean
  naver: boolean
}

export async function getMallList(
  supabase: SupabaseClient,
  brandId: string
): Promise<string[]> {
  const { data, error } = await supabase.rpc('get_mall_list', { p_brand_id: brandId })
  if (error) throw new Error(`mall list 조회 실패: ${error.message}`)
  return (data ?? []).map((r: { mall_type: string }) => r.mall_type)
}

export async function getOrdersKpis(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange
): Promise<OrderKpis> {
  const { data, error } = await supabase.rpc('get_orders_kpis', {
    p_brand_id: brandId,
    p_mall: mall,
    p_from: range.from,
    p_to: range.to,
  })
  if (error) throw new Error(`orders KPI 조회 실패: ${error.message}`)
  const row = (data ?? [])[0] ?? {
    product_price_total: 0,
    discount_total: 0,
    final_revenue: 0,
    order_count: 0,
    refund_amount: 0,
    new_count: 0,
    member_count: 0,
    guest_count: 0,
    member_new_count: 0,
    member_repeat_count: 0,
  }
  const productPriceTotal = toNum(row.product_price_total)
  const discountTotal = toNum(row.discount_total)
  const finalRevenue = toNum(row.final_revenue)
  const orderCount = Number(row.order_count ?? 0)
  const refundAmount = toNum(row.refund_amount)
  const newCount = Number(row.new_count ?? 0)
  const memberCount = Number(row.member_count ?? 0)
  const guestCount = Number(row.guest_count ?? 0)
  const memberNewCount = Number(row.member_new_count ?? 0)
  const memberRepeatCount = Number(row.member_repeat_count ?? 0)
  const totalRevenue = finalRevenue + refundAmount // 결제합계 (구 컴포넌트 호환)
  const avgOrderValue = orderCount > 0 ? finalRevenue / orderCount : null
  const newOrderRate = orderCount > 0 ? (newCount / orderCount) * 100 : null

  // 방문자 (mall !== 'all' 일 때만)
  let visits: number | null = null
  let conversionRate: number | null = null
  if (mall !== 'all') {
    const { data: vRows, error: vErr } = await supabase
      .from('visitors')
      .select('unique_visits')
      .eq('brand_id', brandId)
      .eq('mall_type', mall)
      .gte('date', range.from)
      .lte('date', range.to)
      .limit(10000)
    if (!vErr && vRows && vRows.length > 0) {
      visits = vRows.reduce(
        (s: number, r) => s + toNum((r as { unique_visits?: number }).unique_visits),
        0
      )
      conversionRate = visits > 0 ? (orderCount / visits) * 100 : null
    }
  }

  return {
    productPriceTotal,
    discountTotal,
    finalRevenue,
    totalRevenue,
    orderCount,
    refundAmount,
    avgOrderValue,
    visits,
    conversionRate,
    newOrderRate,
    memberCount,
    guestCount,
    memberNewCount,
    memberRepeatCount,
  }
}

export async function getDailyOrders(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange,
  inclusion: DailyRevenueInclusion = DEFAULT_DAILY_INCLUSION
): Promise<DailyRow[]> {
  const { data, error } = await supabase.rpc('get_daily_orders', {
    p_brand_id: brandId,
    p_mall: mall,
    p_from: range.from,
    p_to: range.to,
    p_include_points: inclusion.points,
    p_include_credits: inclusion.credits,
    p_include_naver: inclusion.naver,
  })
  if (error) throw new Error(`일별 매출 조회 실패: ${error.message}`)
  return (data ?? []).map((r: { date: string; revenue: number | string; order_count: number }) => {
    const revenue = toNum(r.revenue)
    const count = Number(r.order_count ?? 0)
    return {
      date: String(r.date),
      revenue,
      orderCount: count,
      avgOrderValue: count > 0 ? revenue / count : null,
    }
  })
}

export async function getProductRanking(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange,
  limit = 100
): Promise<ProductRow[]> {
  const { data, error } = await supabase.rpc('get_product_ranking', {
    p_brand_id: brandId,
    p_mall: mall,
    p_from: range.from,
    p_to: range.to,
    p_limit: limit,
  })
  if (error) throw new Error(`상품 순위 조회 실패: ${error.message}`)
  const rows = (data ?? []).map((r: { product_name: string; qty: number; amount: number | string }) => ({
    product_name: r.product_name ?? '상품',
    qty: Number(r.qty ?? 0),
    amount: toNum(r.amount),
  }))
  const total = rows.reduce((s: number, r: { amount: number }) => s + r.amount, 0)
  return rows.map((r: { product_name: string; qty: number; amount: number }) => ({
    ...r,
    share: total > 0 ? (r.amount / total) * 100 : 0,
  }))
}

export async function getVisitors(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange
): Promise<VisitorRow> {
  if (mall === 'all') return { totalVisits: 0, uniqueVisits: 0, daily: [] }
  const { data } = await supabase
    .from('visitors')
    .select('date, total_visits, unique_visits')
    .eq('brand_id', brandId)
    .eq('mall_type', mall)
    .gte('date', range.from)
    .lte('date', range.to)
    .order('date', { ascending: true })
    .limit(10000)
  const rows = (data ?? []) as { date: string; total_visits?: number; unique_visits?: number }[]
  const totalVisits = rows.reduce((s, r) => s + toNum(r.total_visits), 0)
  const uniqueVisits = rows.reduce((s, r) => s + toNum(r.unique_visits), 0)
  const daily = rows.map((r) => ({ date: r.date, visits: toNum(r.unique_visits) }))
  return { totalVisits, uniqueVisits, daily }
}

export async function getTrafficSources(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange
): Promise<TrafficRow[]> {
  if (mall === 'all') return []
  const { data } = await supabase
    .from('visitors')
    .select('metadata')
    .eq('brand_id', brandId)
    .eq('mall_type', mall)
    .lte('date', range.to)
    .order('date', { ascending: false })
    .limit(1)
  const row = (data ?? [])[0] as { metadata?: { inflows?: Array<Record<string, unknown>> } } | undefined
  const inflows = row?.metadata?.inflows ?? []
  const parsed = inflows.map((it) => ({
    domain: String(it.domain ?? it.host ?? it.name ?? '알 수 없음'),
    visits: toNum((it.visit_count ?? it.visits ?? it.count) as number | string | null),
  }))
  const total = parsed.reduce((s, r) => s + r.visits, 0)
  return parsed
    .map((r) => ({ ...r, share: total > 0 ? (r.visits / total) * 100 : 0 }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 10)
}

export async function getOrderLines(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange
): Promise<OrderLineRow[]> {
  const PAGE = 1000
  const all: OrderLineRow[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase
      .rpc('get_order_lines', {
        p_brand_id: brandId,
        p_mall: mall,
        p_from: range.from,
        p_to: range.to,
      })
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`주문 라인 조회 실패: ${error.message}`)
    const chunk = (data ?? []) as Array<{
      order_date: string
      order_no: string
      mall_type: string
      category_name: string
      product_no: string | null
      product_name: string
      option_value: string | null
      qty: number | string
      amount: number | string
    }>
    for (const r of chunk) {
      all.push({
        orderDate: r.order_date,
        orderNo: r.order_no,
        mallType: r.mall_type,
        categoryName: r.category_name,
        productNo: r.product_no,
        productName: r.product_name,
        optionValue: r.option_value,
        qty: Number(r.qty ?? 0),
        amount: toNum(r.amount),
      })
    }
    if (chunk.length < PAGE) break
    from += PAGE
    if (from > 200000) break // safety
  }
  return all
}
