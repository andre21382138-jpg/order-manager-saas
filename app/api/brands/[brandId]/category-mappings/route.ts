import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ brandId: string }> }
) {
  const { brandId } = await ctx.params
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  // PostgREST 1회 최대 1000행 → 페이지 반복 (팔레오 매핑 798개, 곧 초과)
  const PAGE = 1000
  const mappings: {
    id: string
    product_name: string | null
    product_no: string
    category_id: string
    product_categories: unknown
  }[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error: mErr } = await supabase
      .from('product_category_mappings')
      .select('id, product_name, product_no, category_id, product_categories(name)')
      .eq('brand_id', brandId)
      .order('product_name')
      .order('id')
      .range(from, from + PAGE - 1)
    if (mErr) {
      return NextResponse.json({ error: mErr.message }, { status: 500 })
    }
    mappings.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }

  const categories: { id: string; name: string }[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error: cErr } = await supabase
      .from('product_categories')
      .select('id, name')
      .eq('brand_id', brandId)
      .order('name')
      .order('id')
      .range(from, from + PAGE - 1)
    if (cErr) {
      return NextResponse.json({ error: cErr.message }, { status: 500 })
    }
    categories.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }

  const shaped = mappings.map((m) => {
    const cat = m.product_categories as unknown as { name: string } | null
    return {
      id: m.id,
      productName: m.product_name,
      productNo: m.product_no,
      categoryId: m.category_id,
      categoryName: cat?.name ?? '',
    }
  })
  return NextResponse.json({ mappings: shaped, categories })
}
