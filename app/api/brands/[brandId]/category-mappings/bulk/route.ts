import { NextResponse } from 'next/server'
import { requireBrandAccess } from '@/lib/auth/guards'
import { createAdminClient } from '@/lib/supabase/admin'
import { validateBulkCategoryInput } from '@/lib/products/bulk-category'

// 선택한 상품들에 상품구분을 한 번에 지정 (이름이 없으면 상품구분 생성, 기존 지정은 덮어씀)
export async function POST(
  request: Request,
  ctx: { params: Promise<{ brandId: string }> }
) {
  const { brandId } = await ctx.params
  const access = await requireBrandAccess(brandId)
  if ('response' in access) return access.response

  const body = await request.json().catch(() => null)
  const checked = validateBulkCategoryInput(body)
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 })
  const { categoryName, products } = checked.value

  const admin = createAdminClient()

  // 이 브랜드 catalog에 있는 상품코드만 허용 (URL 길이 제한 때문에 나눠 조회)
  const productNos = products.map((p) => p.productNo)
  const known = new Set<string>()
  for (let i = 0; i < productNos.length; i += 200) {
    const { data, error } = await admin
      .from('catalog_products')
      .select('product_no')
      .eq('brand_id', brandId)
      .in('product_no', productNos.slice(i, i + 200))
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    for (const r of data ?? []) known.add(r.product_no)
  }
  if (productNos.some((no) => !known.has(no))) {
    return NextResponse.json({ error: '이 브랜드에 없는 상품이 포함되어 있습니다' }, { status: 400 })
  }

  // 상품구분 find-or-create (동시 생성에도 UNIQUE(brand_id,name)로 하나만)
  const { data: existing } = await admin
    .from('product_categories')
    .select('id')
    .eq('brand_id', brandId)
    .eq('name', categoryName)
    .maybeSingle()
  let categoryId = existing?.id as string | undefined
  const createdCategory = !categoryId
  if (!categoryId) {
    const { data: created, error: cErr } = await admin
      .from('product_categories')
      .upsert({ brand_id: brandId, name: categoryName }, { onConflict: 'brand_id,name' })
      .select('id')
      .single()
    if (cErr || !created) {
      return NextResponse.json({ error: `상품구분 생성 실패: ${cErr?.message ?? ''}` }, { status: 500 })
    }
    categoryId = created.id
  }

  // 한 번의 upsert — 전부 반영되거나 전부 실패
  const { error: mErr } = await admin.from('product_category_mappings').upsert(
    products.map((p) => ({
      brand_id: brandId,
      category_id: categoryId,
      product_no: p.productNo,
      product_name: p.productName,
    })),
    { onConflict: 'brand_id,product_no' }
  )
  if (mErr) {
    return NextResponse.json({ error: `상품구분 지정 실패: ${mErr.message}` }, { status: 500 })
  }

  return NextResponse.json({ categoryId, categoryName, createdCategory, count: products.length })
}
