import { notFound } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { OrdersPage } from '@/components/orders/orders-page'
import { prevMonthRange } from '@/lib/dates/prev-month-range'
import { getInflowRanking } from '@/lib/queries/inflow'
import {
  getMallList,
  getOrdersKpis,
  getDailyOrders,
  getProductRanking,
  getVisitors,
  getTrafficSources,
  type DateRange,
} from '@/lib/queries/orders'

function kstNow(): Date {
  return new Date(Date.now() + 9 * 60 * 60 * 1000)
}
function ymd(d: Date): string {
  return d.toISOString().slice(0, 10)
}
function defaultRange(): DateRange {
  const now = kstNow()
  const yesterday = new Date(now.getTime() - 86400000)
  const firstOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  // 오늘이 1일이면 당월 = 오늘 하나뿐이라 데이터 부족 → 최근 30일 fallback
  if (firstOfMonth.getTime() >= yesterday.getTime()) {
    return {
      from: ymd(new Date(yesterday.getTime() - 29 * 86400000)),
      to: ymd(yesterday),
    }
  }
  return { from: ymd(firstOfMonth), to: ymd(yesterday) }
}

export default async function BrandOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ brandId: string }>
  searchParams: Promise<{ mall?: string; from?: string; to?: string }>
}) {
  const { brandId } = await params
  const sp = await searchParams

  const supabase = await createServerClient()

  const { data: brand } = await supabase
    .from('brands')
    .select('id, name')
    .eq('id', brandId)
    .single()
  if (!brand) notFound()

  // 쿼리 params 검증
  const dr = defaultRange()
  const range: DateRange = {
    from: sp.from ?? dr.from,
    to: sp.to ?? dr.to,
  }
  const malls = await getMallList(supabase, brandId)
  const mall = malls.length === 1
    ? malls[0]
    : (sp.mall && (sp.mall === 'all' || malls.includes(sp.mall)) ? sp.mall : 'all')

  const prevRange: DateRange = prevMonthRange(range)

  const isAllMultimall = mall === 'all' && malls.length >= 2
  const [kpis, daily, products, visitors, traffic, prevKpis, prevProducts, prevVisitors, prevTraffic] = await Promise.all([
    getOrdersKpis(supabase, brandId, mall, range),
    getDailyOrders(supabase, brandId, mall, range),
    getProductRanking(supabase, brandId, mall, range),
    getVisitors(supabase, brandId, mall, range),
    getTrafficSources(supabase, brandId, mall, range),
    getOrdersKpis(supabase, brandId, mall, prevRange),
    getProductRanking(supabase, brandId, mall, prevRange),
    getVisitors(supabase, brandId, mall, prevRange),
    getTrafficSources(supabase, brandId, mall, prevRange),
  ])

  // 전체 뷰 (2개 이상 몰): 몰별 매출 비교용 데이터 + 몰별 상품 순위
  const perMallKpis: {
    mall: string
    kpis: Awaited<ReturnType<typeof getOrdersKpis>>
    prevKpis: Awaited<ReturnType<typeof getOrdersKpis>>
    products: Awaited<ReturnType<typeof getProductRanking>>
    prevProducts: Awaited<ReturnType<typeof getProductRanking>>
  }[] = []
  if (isAllMultimall) {
    const results = await Promise.all(
      malls.flatMap((m) => [
        getOrdersKpis(supabase, brandId, m, range),
        getOrdersKpis(supabase, brandId, m, prevRange),
        getProductRanking(supabase, brandId, m, range),
        getProductRanking(supabase, brandId, m, prevRange),
      ])
    )
    for (let i = 0; i < malls.length; i++) {
      perMallKpis.push({
        mall: malls[i],
        kpis: results[i * 4] as Awaited<ReturnType<typeof getOrdersKpis>>,
        prevKpis: results[i * 4 + 1] as Awaited<ReturnType<typeof getOrdersKpis>>,
        products: results[i * 4 + 2] as Awaited<ReturnType<typeof getProductRanking>>,
        prevProducts: results[i * 4 + 3] as Awaited<ReturnType<typeof getProductRanking>>,
      })
    }
  }

  const hasVisitors = mall !== 'all' && visitors.daily.length > 0
  // 신규/재구매는 자사몰(cafe24 회원) 데이터. 스마트스토어는 게스트 구매 다수라 무의미.
  // visitors 매칭 있는 cafe24 mall에만 표시.
  const hasNewData = hasVisitors && kpis.newOrderRate !== null

  // 스마트스토어 몰: 주문 유입경로별 매출 Top 10 (방문자 통계 API가 없어 주문 기준)
  let inflow: Awaited<ReturnType<typeof getInflowRanking>> | null = null
  if (mall !== 'all') {
    const { data: cred } = await supabase
      .from('brand_credentials')
      .select('channel')
      .eq('brand_id', brandId)
      .eq('channel_account', mall)
      .eq('status', 'active')
      .maybeSingle()
    if (cred?.channel === 'smartstore') inflow = await getInflowRanking(supabase, brandId, mall, range, 1000)
  }

  return (
    <OrdersPage
      brand={brand}
      malls={malls}
      mall={mall}
      range={range}
      kpis={kpis}
      daily={daily}
      products={products}
      visitors={visitors}
      traffic={traffic}
      hasVisitors={hasVisitors}
      inflow={inflow}
      hasNewData={hasNewData}
      prevRange={prevRange}
      prevKpis={prevKpis}
      prevProducts={prevProducts}
      prevVisitors={prevVisitors}
      prevTraffic={prevTraffic}
      perMallKpis={perMallKpis}
    />
  )
}
