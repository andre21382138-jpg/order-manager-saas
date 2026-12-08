'use client'
import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ProductCostEditor } from './product-cost-editor'
import { getCatalogProducts, type CatalogProductRow } from '@/lib/queries/products'
import { groupSearchResults, normalizeQuery } from '@/lib/products/search'
import type { Store } from './products-client'

type SyncStatus = {
  latest: {
    id: string
    status: 'pending' | 'running' | 'completed' | 'failed'
    started_at: string | null
    completed_at: string | null
    error_message: string | null
    result_summary: Record<string, unknown> | null
    created_at: string
  } | null
}

async function fetchSyncStatus(brandId: string, mall: string): Promise<SyncStatus> {
  const r = await fetch(`/api/brands/${brandId}/products-sync/status?mall=${encodeURIComponent(mall)}`)
  if (!r.ok) throw new Error('sync 상태 조회 실패')
  return r.json()
}

function fmtWon(n: number | null): string {
  if (n === null) return '-'
  return `₩${Math.round(n).toLocaleString('ko-KR')}`
}

function fmtKstTime(iso: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000)
  return kst.toISOString().slice(0, 19).replace('T', ' ') + ' KST'
}

// 검색 시 모든 몰 catalog 로드 — 한 몰이 실패해도 나머지는 표시
async function loadAllCatalogs(
  supabase: ReturnType<typeof createBrowserClient>,
  brandId: string,
  malls: string[]
): Promise<{ catalogs: Record<string, CatalogProductRow[]>; failed: string[] }> {
  const results = await Promise.allSettled(malls.map((m) => getCatalogProducts(supabase, brandId, m)))
  const catalogs: Record<string, CatalogProductRow[]> = {}
  const failed: string[] = []
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') catalogs[malls[i]] = r.value
    else failed.push(malls[i])
  })
  return { catalogs, failed }
}

function ProductRows({ rows }: { rows: CatalogProductRow[] }) {
  return (
    <>
      {rows.map((r) => (
        <tr key={r.catalogProductId} className="border-b">
          <td className="whitespace-nowrap py-2 pr-4 font-mono text-xs">{r.productNo}</td>
          <td className="py-2 pr-4">{r.productName}</td>
          <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtWon(r.price)}</td>
          <td className="whitespace-nowrap py-2 pr-4 text-right">
            <ProductCostEditor productId={r.catalogProductId} initialCost={r.cost} />
          </td>
        </tr>
      ))}
    </>
  )
}

function TableHead() {
  return (
    <thead className="sticky top-0 bg-background">
      <tr className="border-b text-left text-muted-foreground">
        <th className="whitespace-nowrap py-2 pr-4">상품코드</th>
        <th className="whitespace-nowrap py-2 pr-4">상품명</th>
        <th className="whitespace-nowrap py-2 pr-4 text-right">판매가</th>
        <th className="whitespace-nowrap py-2 pr-4 text-right">원가</th>
      </tr>
    </thead>
  )
}

export function ProductInfoTab({
  brandId,
  mall,
  channel,
  stores,
}: {
  brandId: string
  mall: string
  channel: 'cafe24' | 'smartstore' | null
  stores: Store[]
}) {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [running, setRunning] = useState(false)
  const [query, setQuery] = useState('')
  const searching = normalizeQuery(query) !== ''
  const allMalls = useMemo(() => stores.map((s) => s.channelAccount), [stores])

  const status = useSWR(
    channel ? ['product-sync-status', brandId, mall] : null,
    () => fetchSyncStatus(brandId, mall),
    { refreshInterval: running ? 3000 : 0 }
  )

  const catalog = useSWR(
    channel ? ['catalog-products', brandId, mall] : null,
    () => getCatalogProducts(supabase, brandId, mall)
  )

  const allCatalogs = useSWR(
    searching ? ['catalog-products-all', brandId, allMalls.join('|')] : null,
    () => loadAllCatalogs(supabase, brandId, allMalls)
  )
  const groups = useMemo(
    () => groupSearchResults(allMalls, allCatalogs.data?.catalogs ?? {}, query),
    [allMalls, allCatalogs.data, query]
  )

  const latest = status.data?.latest ?? null
  useEffect(() => {
    if (!latest) return
    if (latest.status === 'pending' || latest.status === 'running') {
      setRunning(true)
    } else if (running && (latest.status === 'completed' || latest.status === 'failed')) {
      setRunning(false)
      catalog.mutate()
      router.refresh()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.status])

  async function triggerSync() {
    const res = await fetch(`/api/brands/${brandId}/products-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mall }),
    })
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      alert(j.error ?? 'sync 요청 실패')
      return
    }
    setRunning(true)
    status.mutate()
  }

  if (!channel) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          지원되지 않는 스토어입니다.
        </CardContent>
      </Card>
    )
  }

  const channelLabel = channel === 'cafe24' ? '카페24' : '스마트스토어'

  const rows = catalog.data ?? []
  const inProgress = running || latest?.status === 'pending' || latest?.status === 'running'

  const statusLabel = (s: string | undefined): string => {
    switch (s) {
      case 'pending':
        return '대기 중'
      case 'running':
        return '진행 중'
      case 'completed':
        return '완료'
      case 'failed':
        return '실패'
      default:
        return s ?? ''
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-base">
              {searching
                ? `상품 정보 — 검색 ${groups.reduce((n, g) => n + g.rows.length, 0)}개 (전체 몰)`
                : `상품 정보 (${rows.length}개)`}
            </CardTitle>
            <input
              type="search"
              placeholder="상품명 / 코드 검색 (전체 몰)"
              className="w-56 rounded-md border border-input bg-background px-3 py-1 text-sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {latest && (
              <span>
                최근 업데이트: {fmtKstTime(latest.completed_at ?? latest.started_at ?? latest.created_at)} ·{' '}
                <span className={latest.status === 'failed' ? 'text-red-700' : ''}>
                  {statusLabel(latest.status)}
                </span>
              </span>
            )}
            <Button size="sm" onClick={triggerSync} disabled={inProgress}>
              {inProgress ? '🔄 불러오는 중...' : `🔄 ${channelLabel} 상품 불러오기`}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {latest?.status === 'failed' && (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-800">
            직전 업데이트 실패: {latest.error_message}
          </div>
        )}
        {searching ? (
          <div className="max-h-[70vh] space-y-6 overflow-y-auto">
            {allCatalogs.isLoading && (
              <p className="py-4 text-center text-sm text-muted-foreground">전체 몰 상품 불러오는 중...</p>
            )}
            {!allCatalogs.isLoading &&
              groups.map((g) => (
                <section key={g.mall}>
                  <h3 className="mb-1 text-sm font-semibold">
                    ■ {g.mall} ({g.rows.length}개)
                  </h3>
                  <table className="w-full text-sm">
                    <TableHead />
                    <tbody>
                      {allCatalogs.data?.failed.includes(g.mall) ? (
                        <tr>
                          <td colSpan={4} className="py-3 text-center text-red-700">
                            이 몰의 상품을 불러오지 못했습니다
                          </td>
                        </tr>
                      ) : g.rows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-3 text-center text-muted-foreground">
                            검색 결과 없음
                          </td>
                        </tr>
                      ) : (
                        <ProductRows rows={g.rows} />
                      )}
                    </tbody>
                  </table>
                </section>
              ))}
          </div>
        ) : (
        <div className="max-h-[70vh] overflow-y-auto">
          <table className="w-full text-sm">
            <TableHead />
            <tbody>
              {catalog.isLoading && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-muted-foreground">
                    불러오는 중...
                  </td>
                </tr>
              )}
              {!catalog.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-muted-foreground">
                    상품이 없습니다. 위의 <b>[{channelLabel} 상품 불러오기]</b> 버튼을 눌러 {channelLabel}에서 최신 목록을 받아오세요.
                  </td>
                </tr>
              )}
              <ProductRows rows={rows} />
            </tbody>
          </table>
        </div>
        )}
      </CardContent>
    </Card>
  )
}
