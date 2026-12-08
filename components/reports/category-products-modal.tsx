'use client'
import useSWR from 'swr'
import { createBrowserClient } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { getCategoryProductSales, type DateRange } from '@/lib/queries/reports'

function fmtWon(n: number): string {
  return `₩${Math.round(n).toLocaleString('ko-KR')}`
}

// 결산조회 — 상품구분명 클릭 시 몰·상품명·옵션별 판매수량/매출액
export function CategoryProductsModal({
  brandId,
  mall,
  range,
  category,
  onClose,
}: {
  brandId: string
  mall: string
  range: DateRange
  category: { id: string | null; name: string }
  onClose: () => void
}) {
  const supabase = createBrowserClient()
  const sales = useSWR(
    ['category-product-sales', brandId, mall, range.from, range.to, category.id ?? '__unmapped__'],
    () => getCategoryProductSales(supabase, brandId, mall, range, category.id)
  )
  const rows = sales.data ?? []
  const totalQty = rows.reduce((n, r) => n + r.qty, 0)
  const totalAmount = rows.reduce((n, r) => n + r.amount, 0)

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {category.name} — 상품별 판매 ({range.from} ~ {range.to}
            {mall !== 'all' ? ` · ${mall}` : ''})
          </DialogTitle>
        </DialogHeader>
        <div className="max-h-[65vh] overflow-y-auto">
          {sales.isLoading && <p className="py-6 text-center text-sm text-muted-foreground">불러오는 중...</p>}
          {sales.error && <p className="py-6 text-center text-sm text-red-600">{(sales.error as Error).message}</p>}
          {!sales.isLoading && !sales.error && (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b text-left text-muted-foreground">
                  <th className="whitespace-nowrap py-2 pr-4">몰</th>
                  <th className="py-2 pr-4">상품명</th>
                  <th className="py-2 pr-4">옵션</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-right">판매수량</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-right">매출액</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-muted-foreground">판매 내역 없음</td>
                  </tr>
                )}
                {rows.map((r, i) => (
                  <tr key={`${r.mallType}-${r.productNo ?? ''}-${r.optionValue ?? ''}-${i}`} className="border-b align-top">
                    <td className="whitespace-nowrap py-2 pr-4">{r.mallType}</td>
                    <td className="py-2 pr-4 break-words">{r.productName}</td>
                    <td className="py-2 pr-4 text-xs text-muted-foreground break-words">{r.optionValue ?? '-'}</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{r.qty.toLocaleString('ko-KR')}개</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtWon(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="font-semibold">
                    <td className="py-2 pr-4" colSpan={3}>합계 ({rows.length}개 상품)</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{totalQty.toLocaleString('ko-KR')}개</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtWon(totalAmount)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
