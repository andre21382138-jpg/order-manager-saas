'use client'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { SettlementRow } from '@/lib/queries/reports'
import { summarizeSettlement } from '@/lib/reports/summarize'

function fmtWon(n: number): string {
  return `₩${Math.round(n).toLocaleString('ko-KR')}`
}
function fmtCount(n: number): string {
  return n.toLocaleString('ko-KR')
}

type Props = {
  rows: SettlementRow[]
  isLoading: boolean
  onDetailClick: (categoryId: string, categoryName: string) => void
  onCategoryClick: (categoryId: string | null, categoryName: string) => void
}

// 기본은 상품구분 한 줄씩 — 상품구분명 클릭 시 상품별 판매 팝업
export function SettlementTable({ rows, isLoading, onDetailClick, onCategoryClick }: Props) {
  const [query, setQuery] = useState('')
  const summaries = useMemo(() => summarizeSettlement(rows, query), [rows, query])

  const totalRevenue = summaries.reduce((n, s) => n + s.totalAmount, 0)
  const totalAdCost = summaries.reduce((n, s) => n + s.adCost, 0)
  const categoryCount = summaries.filter((s) => !s.isUnmappedAdRow).length

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">
            결산조회 · 상품구분 {categoryCount}개 · 총 매출 <b>{fmtWon(totalRevenue)}</b> · 총 광고비 <b>{fmtWon(totalAdCost)}</b>
          </CardTitle>
          <input
            type="search"
            placeholder="상품구분 / 상품명 / 옵션 검색"
            className="rounded-md border border-input bg-background px-3 py-1 text-sm w-72"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="py-8 text-center text-sm text-muted-foreground">불러오는 중...</div>
        )}
        {!isLoading && (
          <div className="max-h-[75vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4">상품구분</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-right">판매수량</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-right">총 매출액</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-right">총 광고비</th>
                  <th className="whitespace-nowrap py-2 pr-4 text-center">광고 세부</th>
                </tr>
              </thead>
              <tbody>
                {summaries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-muted-foreground">데이터 없음</td>
                  </tr>
                )}
                {summaries.map((s) =>
                  s.isUnmappedAdRow ? (
                    <tr key={s.key} className="border-b bg-amber-50">
                      <td className="py-2 pr-4 font-medium text-amber-900" colSpan={3}>
                        {s.categoryName} — 매핑되지 않은 광고그룹/캠페인 비용 (광고매칭 완료 시 각 카테고리로 이동)
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right font-medium text-amber-900">
                        {fmtWon(s.adCost)}
                      </td>
                      <td></td>
                    </tr>
                  ) : (
                    <tr key={s.key} className="border-b">
                      <td className="py-2 pr-4">
                        <button
                          type="button"
                          className="text-left font-medium text-blue-700 hover:underline"
                          onClick={() => onCategoryClick(s.categoryId, s.categoryName)}
                        >
                          {s.categoryName}
                        </button>
                        {s.categoryId === null && (
                          <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-xs text-amber-800">⚠️</span>
                        )}
                        <span className="ml-2 text-xs text-muted-foreground">상품 {s.productCount}개</span>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtCount(s.qty)}개</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right font-medium">{fmtWon(s.totalAmount)}</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtWon(s.adCost)}</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-center">
                        {s.categoryId !== null && (
                          <Button size="sm" variant="outline" onClick={() => onDetailClick(s.categoryId as string, s.categoryName)}>
                            상세보기
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
