'use client'
import { useEffect, useMemo, useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ProductCostEditor } from './product-cost-editor'
import { getCatalogProducts, type CatalogProductRow } from '@/lib/queries/products'
import { applyViewFilters, groupSearchResults, normalizeQuery } from '@/lib/products/search'
import type { Store } from './products-client'
import { CategoryAssignDialog, type SelectedProduct } from './category-assign-dialog'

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

type MappingsData = { byProductNo: Record<string, string>; names: string[] }

async function fetchCategoryMappings(brandId: string): Promise<MappingsData> {
  const r = await fetch(`/api/brands/${brandId}/category-mappings`)
  if (!r.ok) throw new Error('상품구분 조회 실패')
  const j = await r.json()
  const byProductNo: Record<string, string> = {}
  for (const m of j.mappings ?? []) byProductNo[m.productNo] = m.categoryName
  return { byProductNo, names: (j.categories ?? []).map((c: { name: string }) => c.name) }
}

// 선택 상태·현재 상품구분을 표 행/머리글에 전달
type Selection = {
  selected: Record<string, SelectedProduct>
  toggle: (r: CatalogProductRow) => void
  setMany: (rows: CatalogProductRow[], checked: boolean) => void
  currentByProductNo: Record<string, string>
}

const COLS = 6

function ProductRows({ rows, sel }: { rows: CatalogProductRow[]; sel: Selection }) {
  return (
    <>
      {rows.map((r) => (
        <tr key={r.catalogProductId} className="border-b">
          <td className="py-2 pr-2">
            <input
              type="checkbox"
              aria-label={`${r.productName} 선택`}
              checked={!!sel.selected[r.productNo]}
              onChange={() => sel.toggle(r)}
            />
          </td>
          <td className="whitespace-nowrap py-2 pr-4 font-mono text-xs">{r.productNo}</td>
          <td className="py-2 pr-4">{r.productName}</td>
          <td className="py-2 pr-4 text-xs text-muted-foreground">{sel.currentByProductNo[r.productNo] ?? '-'}</td>
          <td className="whitespace-nowrap py-2 pr-4 text-right">{fmtWon(r.price)}</td>
          <td className="whitespace-nowrap py-2 pr-4 text-right">
            <ProductCostEditor productId={r.catalogProductId} initialCost={r.cost} />
          </td>
        </tr>
      ))}
    </>
  )
}

function TableHead({ rows, sel }: { rows: CatalogProductRow[]; sel: Selection }) {
  const allChecked = rows.length > 0 && rows.every((r) => sel.selected[r.productNo])
  return (
    <thead className="sticky top-0 bg-background">
      <tr className="border-b text-left text-muted-foreground">
        <th className="py-2 pr-2">
          <input
            type="checkbox"
            aria-label="전체 선택"
            disabled={rows.length === 0}
            checked={allChecked}
            onChange={() => sel.setMany(rows, !allChecked)}
          />
        </th>
        <th className="whitespace-nowrap py-2 pr-4">상품코드</th>
        <th className="whitespace-nowrap py-2 pr-4">상품명</th>
        <th className="whitespace-nowrap py-2 pr-4">상품구분</th>
        <th className="whitespace-nowrap py-2 pr-4 text-right">판매가</th>
        <th className="whitespace-nowrap py-2 pr-4 text-right">원가</th>
      </tr>
    </thead>
  )
}

function statusLabel(s: string | undefined): string {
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

// 몰별 "상품 불러오기" — 최근 업데이트 상태 + 버튼 (몰마다 따로 동기화)
function MallSyncControl({
  brandId,
  store,
  onCompleted,
}: {
  brandId: string
  store: Store
  onCompleted: () => void
}) {
  const mall = store.channelAccount
  const [running, setRunning] = useState(false)
  const status = useSWR(
    ['product-sync-status', brandId, mall],
    () => fetchSyncStatus(brandId, mall),
    { refreshInterval: running ? 3000 : 0 }
  )
  const latest = status.data?.latest ?? null

  useEffect(() => {
    if (!latest) return
    if (latest.status === 'pending' || latest.status === 'running') {
      setRunning(true)
    } else if (running && (latest.status === 'completed' || latest.status === 'failed')) {
      setRunning(false)
      onCompleted()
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

  const channelLabel = store.channel === 'cafe24' ? '카페24' : '스마트스토어'
  const inProgress = running || latest?.status === 'pending' || latest?.status === 'running'

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {latest && (
        <span>
          최근 업데이트: {fmtKstTime(latest.completed_at ?? latest.started_at ?? latest.created_at)} ·{' '}
          <span className={latest.status === 'failed' ? 'text-red-700' : ''}>{statusLabel(latest.status)}</span>
          {latest.status === 'failed' && latest.error_message && (
            <span className="text-red-700"> ({latest.error_message})</span>
          )}
        </span>
      )}
      <Button size="sm" variant="outline" onClick={triggerSync} disabled={inProgress}>
        {inProgress ? '🔄 불러오는 중...' : `🔄 ${channelLabel} 상품 불러오기`}
      </Button>
    </div>
  )
}

export function ProductInfoTab({ brandId, stores }: { brandId: string; stores: Store[] }) {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [query, setQuery] = useState('')
  const searching = normalizeQuery(query) !== ''
  const allMalls = useMemo(() => stores.map((s) => s.channelAccount), [stores])

  // 항상 전체 몰 상품을 몰별 섹션으로 표시 (검색 시 각 섹션 안에서 필터)
  const allCatalogs = useSWR(['catalog-products-all', brandId, allMalls.join('|')], () =>
    loadAllCatalogs(supabase, brandId, allMalls)
  )
  const groups = useMemo(
    () => groupSearchResults(allMalls, allCatalogs.data?.catalogs ?? {}, query),
    [allMalls, allCatalogs.data, query]
  )

  // 상품구분 일괄 지정 — 선택은 검색어를 바꿔도 유지
  const { mutate: globalMutate } = useSWRConfig()
  const mappings = useSWR(['category-mappings-all', brandId], () => fetchCategoryMappings(brandId))
  const [selected, setSelected] = useState<Record<string, SelectedProduct>>({})
  const [assignOpen, setAssignOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const selectedList = Object.values(selected)
  const sel: Selection = {
    selected,
    currentByProductNo: mappings.data?.byProductNo ?? {},
    toggle: (r) =>
      setSelected((prev) => {
        const next = { ...prev }
        if (next[r.productNo]) delete next[r.productNo]
        else next[r.productNo] = { productNo: r.productNo, productName: r.productName }
        return next
      }),
    setMany: (rows, checked) =>
      setSelected((prev) => {
        const next = { ...prev }
        for (const r of rows) {
          if (checked) next[r.productNo] = { productNo: r.productNo, productName: r.productName }
          else delete next[r.productNo]
        }
        return next
      }),
  }

  // 보기 필터 — 몰(기본 전체) + 상품구분 미지정만
  const [mallFilter, setMallFilter] = useState<string>('all')
  const [unmappedOnly, setUnmappedOnly] = useState(false)
  const visibleGroups = useMemo(
    () =>
      applyViewFilters(groups, {
        mall: mallFilter,
        unmappedOnly,
        currentByProductNo: mappings.data?.byProductNo ?? {},
      }),
    [groups, mallFilter, unmappedOnly, mappings.data]
  )
  const shownTotal = visibleGroups.reduce((n, g) => n + g.rows.length, 0)
  const filtered = searching || unmappedOnly

  function onAssigned(message: string) {
    setAssignOpen(false)
    setSelected({})
    setNotice(message)
    mappings.mutate()
    // 상품구분 탭 데이터도 갱신
    globalMutate(
      (key) => Array.isArray(key) && ['mappings-summary', 'mapped', 'unmapped'].includes(key[0] as string)
    )
  }

  function onSyncCompleted() {
    allCatalogs.mutate()
    router.refresh()
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-3">
          <CardTitle className="text-base">
            상품 정보 — {shownTotal.toLocaleString('ko-KR')}개
          </CardTitle>
          <input
            type="search"
            placeholder="상품명 / 코드 검색"
            className="w-56 rounded-md border border-input bg-background px-3 py-1 text-sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {[{ key: 'all', label: '전체' }, ...stores.map((s) => ({ key: s.channelAccount, label: s.channelAccount }))].map(
            (m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMallFilter(m.key)}
                className={
                  mallFilter === m.key
                    ? 'rounded-md border border-foreground bg-foreground px-3 py-1 text-sm font-medium text-background'
                    : 'rounded-md border border-input bg-background px-3 py-1 text-sm text-muted-foreground hover:bg-muted'
                }
              >
                {m.label}
              </button>
            )
          )}
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 text-sm">
            <input type="checkbox" checked={unmappedOnly} onChange={(e) => setUnmappedOnly(e.target.checked)} />
            상품구분 미지정만
          </label>
        </div>
      </CardHeader>
      <CardContent>
        {notice && (
          <div className="mb-3 flex items-center justify-between rounded-md border border-green-200 bg-green-50 p-2 text-sm text-green-800">
            <span>{notice}</span>
            <button type="button" className="text-xs underline" onClick={() => setNotice(null)}>닫기</button>
          </div>
        )}
        {selectedList.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-slate-50 p-2 text-sm">
            <span className="font-medium">선택 {selectedList.length}개</span>
            <Button size="sm" onClick={() => setAssignOpen(true)}>상품구분 지정</Button>
            <Button size="sm" variant="outline" onClick={() => setSelected({})}>선택 해제</Button>
          </div>
        )}
        {assignOpen && (
          <CategoryAssignDialog
            brandId={brandId}
            selected={selectedList}
            currentByProductNo={mappings.data?.byProductNo ?? {}}
            categoryNames={mappings.data?.names ?? []}
            onClose={() => setAssignOpen(false)}
            onSaved={onAssigned}
          />
        )}
        {allCatalogs.isLoading && (
          <p className="py-4 text-center text-sm text-muted-foreground">전체 몰 상품 불러오는 중...</p>
        )}
        {!allCatalogs.isLoading && (
          <div className="max-h-[75vh] space-y-6 overflow-y-auto">
            {visibleGroups.map((g) => {
              const store = stores.find((s) => s.channelAccount === g.mall)!
              const channelLabel = store.channel === 'cafe24' ? '카페24' : '스마트스토어'
              const failed = allCatalogs.data?.failed.includes(g.mall)
              const total = allCatalogs.data?.catalogs[g.mall]?.length ?? 0
              return (
                <section key={g.mall}>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      ■ {g.mall} ({g.rows.length.toLocaleString('ko-KR')}개)
                    </h3>
                    <MallSyncControl brandId={brandId} store={store} onCompleted={onSyncCompleted} />
                  </div>
                  <table className="w-full text-sm">
                    <TableHead rows={g.rows} sel={sel} />
                    <tbody>
                      {failed ? (
                        <tr>
                          <td colSpan={COLS} className="py-3 text-center text-red-700">
                            이 몰의 상품을 불러오지 못했습니다
                          </td>
                        </tr>
                      ) : g.rows.length === 0 ? (
                        <tr>
                          <td colSpan={COLS} className="py-3 text-center text-muted-foreground">
                            {total > 0 && unmappedOnly && !searching ? (
                              '상품구분 미지정 상품이 없습니다'
                            ) : filtered || total > 0 ? (
                              '조건에 맞는 상품 없음'
                            ) : (
                              <>
                                상품이 없습니다. <b>[{channelLabel} 상품 불러오기]</b> 버튼을 눌러 최신 목록을 받아오세요.
                              </>
                            )}
                          </td>
                        </tr>
                      ) : (
                        <ProductRows rows={g.rows} sel={sel} />
                      )}
                    </tbody>
                  </table>
                </section>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
