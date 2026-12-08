'use client'

import { useRouter, usePathname } from 'next/navigation'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type Brand = {
  id: string
  name: string
  color: string | null
}

export function BrandSwitcher({
  currentBrandId,
  brands,
  canAddBrand = false,
}: {
  currentBrandId: string | null
  brands: Brand[]
  canAddBrand?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()

  // 상위 서버 컴포넌트에서 currentBrandId를 못 넘겨줄 때 URL에서 추출 (/brands/{id}/...)
  const pathBrandId = pathname.match(/^\/brands\/([^/]+)/)?.[1] ?? null
  const effectiveBrandId = currentBrandId ?? pathBrandId
  const current = brands.find((b) => b.id === effectiveBrandId)

  function switchTo(brandId: string) {
    if (!effectiveBrandId) {
      router.push(`/brands/${brandId}`)
      return
    }
    // /brands/{effective}/... → /brands/{brandId}/...
    const next = pathname.replace(`/brands/${effectiveBrandId}`, `/brands/${brandId}`)
    router.push(next)
  }

  if (brands.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-8 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm hover:bg-accent hover:text-accent-foreground">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: current?.color ?? '#94a3b8' }}
        />
        <span>{current ? current.name : '브랜드 선택'}</span>
        <span className="text-xs text-muted-foreground">▼</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {brands.map((b) => (
          <DropdownMenuItem
            key={b.id}
            onClick={() => switchTo(b.id)}
            className="gap-2"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: b.color ?? '#94a3b8' }}
            />
            <span className="flex-1">{b.name}</span>
            {b.id === effectiveBrandId && <span>✓</span>}
          </DropdownMenuItem>
        ))}
        {canAddBrand && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/brands/new')}>
              + 브랜드 추가
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
