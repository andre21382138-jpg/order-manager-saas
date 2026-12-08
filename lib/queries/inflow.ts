import type { SupabaseClient } from '@supabase/supabase-js'
import type { DateRange } from './orders'

// 스마트스토어 주문 유입경로별 매출 (061 get_inflow_ranking) — 값 없는 주문은 '확인불가'
export type InflowRow = {
  inflowPath: string
  orderCount: number
  revenue: number
  share: number // 전체 유입경로 매출 대비 %
}

type Num = number | string | null | undefined
type RawInflowRow = { inflow_path: string; order_count: Num; revenue: Num; total_revenue: Num }

function toNum(v: Num): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') return Number(v) || 0
  return 0
}

export function inflowFromRows(rows: RawInflowRow[] | null | undefined): InflowRow[] {
  return (rows ?? []).map((r) => {
    const revenue = toNum(r.revenue)
    const total = toNum(r.total_revenue)
    return {
      inflowPath: r.inflow_path,
      orderCount: toNum(r.order_count),
      revenue,
      share: total > 0 ? Math.round((revenue / total) * 10000) / 100 : 0,
    }
  })
}

export async function getInflowRanking(
  supabase: SupabaseClient,
  brandId: string,
  mall: string,
  range: DateRange,
  limit = 10
): Promise<InflowRow[]> {
  const { data, error } = await supabase.rpc('get_inflow_ranking', {
    p_brand_id: brandId,
    p_mall: mall,
    p_from: range.from,
    p_to: range.to,
    p_limit: limit,
  })
  if (error) throw new Error(`유입경로 조회 실패: ${error.message}`)
  return inflowFromRows(data as RawInflowRow[] | null)
}
