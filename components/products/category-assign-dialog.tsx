'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { countOverwrites } from '@/lib/products/bulk-category'

export type SelectedProduct = { productNo: string; productName: string | null }

// 선택한 상품들에 상품구분명을 입력/저장 (기존 이름은 자동완성)
export function CategoryAssignDialog({
  brandId,
  selected,
  currentByProductNo,
  categoryNames,
  onClose,
  onSaved,
}: {
  brandId: string
  selected: SelectedProduct[]
  currentByProductNo: Record<string, string>
  categoryNames: string[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const overwrites = countOverwrites(
    currentByProductNo,
    selected.map((s) => s.productNo),
    name
  )
  const isNewName = name.trim() !== '' && !categoryNames.includes(name.trim())

  async function save() {
    setBusy(true)
    setError(null)
    const r = await fetch(`/api/brands/${brandId}/category-mappings/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryName: name, products: selected }),
    })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) {
      setError(j.error ?? `저장 실패 (${r.status})`)
      return
    }
    onSaved(`${j.count}개 상품을 '${j.categoryName}'(으)로 지정했습니다${j.createdCategory ? ' (새 상품구분)' : ''}`)
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>상품구분 지정 — 선택 {selected.length}개</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="category-name">상품구분명</Label>
            <Input
              id="category-name"
              list="category-name-options"
              autoComplete="off"
              placeholder="예: 산양유_고칼슘"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <datalist id="category-name-options">
              {categoryNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            {isNewName && <p className="text-xs text-muted-foreground">새 상품구분으로 만들어집니다.</p>}
          </div>
          {overwrites > 0 && (
            <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
              선택한 상품 중 {overwrites}개는 이미 다른 상품구분이 지정되어 있어 새 이름으로 바뀝니다.
            </p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>취소</Button>
            <Button type="submit" disabled={busy || name.trim() === ''}>
              {busy ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
