'use client'
import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { InflowRow } from '@/lib/queries/inflow'

const TOP = 10

function fmtWon(n: number): string {
  return `₩${Math.round(n).toLocaleString('ko-KR')}`
}

// 스마트스토어 주문 유입경로별 매출 Top 10 + 더보기 (커머스API 주문 유입경로, 취소·결제대기 제외)
export function InflowRankingTable({ data }: { data: InflowRow[] }) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? data : data.slice(0, TOP)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          🌐 유입경로별 매출 ({expanded || data.length <= TOP ? `전체 ${data.length}개` : `상위 ${TOP}개 / 전체 ${data.length}개`})
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          주문 기준 유입경로입니다 (방문자 기준 아님). 유입경로 정보가 없는 주문은 &lsquo;확인불가&rsquo;로 표시됩니다.
        </p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-4">#</th>
                <th className="py-2 pr-4">유입경로</th>
                <th className="whitespace-nowrap py-2 pr-4 text-right">주문건수</th>
                <th className="whitespace-nowrap py-2 pr-4 text-right">매출액</th>
                <th className="whitespace-nowrap py-2 pr-4 text-right">비중</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-muted-foreground">데이터 없음</td>
                </tr>
              )}
              {shown.map((r, i) => (
                <tr key={r.inflowPath} className="border-b">
                  <td className="py-2 pr-4 font-medium">{i + 1}</td>
                  <td className={r.inflowPath === '확인불가' ? 'py-2 pr-4 text-muted-foreground' : 'py-2 pr-4'}>
                    {r.inflowPath}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                    {r.orderCount.toLocaleString('ko-KR')}건
                  </td>
                  <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">{fmtWon(r.revenue)}</td>
                  <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">{r.share.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.length > TOP && (
          <div className="mt-3 flex justify-center">
            <Button size="sm" variant="outline" onClick={() => setExpanded((v) => !v)}>
              {expanded ? '접기' : `더보기 (전체 ${data.length}개)`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
