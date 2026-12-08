'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
import type { BrandOption, Member } from '@/lib/members/service'

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; member: Member }
  | { kind: 'password'; member: Member }
  | { kind: 'delete'; member: Member }
  | null

async function callApi(url: string, method: string, body?: unknown): Promise<string | null> {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (r.ok) return null
  const data = await r.json().catch(() => ({}))
  return data.error ?? `요청 실패 (${r.status})`
}

export function MembersManager({
  initialMembers,
  brands,
  currentUserId,
}: {
  initialMembers: Member[]
  brands: BrandOption[]
  currentUserId: string
}) {
  const router = useRouter()
  const [dialog, setDialog] = useState<DialogState>(null)
  const brandName = (id: string) => brands.find((b) => b.id === id)?.name ?? '?'

  function brandLabel(m: Member) {
    if (m.isAdmin) return '전체 (관리자)'
    if (m.brandIds.length === 0) return '-'
    return m.brandIds.map(brandName).join(', ')
  }

  function done() {
    setDialog(null)
    router.refresh()
  }

  const actions = (m: Member) =>
    m.isAdmin || m.id === currentUserId ? null : (
      <div className="flex gap-1.5">
        <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'edit', member: m })}>편집</Button>
        <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'password', member: m })}>비번</Button>
        <Button size="sm" variant="outline" className="text-red-600" onClick={() => setDialog({ kind: 'delete', member: m })}>삭제</Button>
      </div>
    )

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold md:text-2xl">회원 관리</h1>
        <Button onClick={() => setDialog({ kind: 'create' })}>+ 회원 추가</Button>
      </div>

      {/* 모바일: 카드 */}
      <ul className="space-y-2 md:hidden">
        {initialMembers.map((m) => (
          <li key={m.id} className="rounded-lg border bg-white p-3">
            <div className="font-semibold">{m.name}</div>
            <div className="text-sm text-muted-foreground">{m.email}</div>
            <div className="mt-1 text-sm">{brandLabel(m)}</div>
            <div className="mt-2">{actions(m)}</div>
          </li>
        ))}
      </ul>

      {/* 데스크톱: 표 */}
      <table className="hidden w-full rounded-lg border bg-white text-sm md:table">
        <thead className="bg-slate-50 text-left text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">이름</th>
            <th className="px-3 py-2 font-medium">이메일</th>
            <th className="px-3 py-2 font-medium">담당 브랜드</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {initialMembers.map((m) => (
            <tr key={m.id} className="border-t">
              <td className="px-3 py-2 font-medium">{m.name}</td>
              <td className="px-3 py-2 text-muted-foreground">{m.email}</td>
              <td className="px-3 py-2">{brandLabel(m)}</td>
              <td className="px-3 py-2">{actions(m)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {dialog?.kind === 'create' && <CreateDialog brands={brands} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'edit' && <EditDialog member={dialog.member} brands={brands} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'password' && <PasswordDialog member={dialog.member} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'delete' && <DeleteDialog member={dialog.member} onClose={() => setDialog(null)} onDone={done} />}
    </div>
  )
}

function BrandChecklist({
  brands,
  selected,
  onChange,
}: {
  brands: BrandOption[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {brands.map((b) => (
        <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-sm">
          <input type="checkbox" checked={selected.includes(b.id)} onChange={() => toggle(b.id)} />
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: b.color ?? '#94a3b8' }} />
          {b.name}
        </label>
      ))}
    </div>
  )
}

function FormDialog({
  title,
  onClose,
  onSubmit,
  submitLabel,
  error,
  busy,
  danger,
  children,
}: {
  title: string
  onClose: () => void
  onSubmit: () => void
  submitLabel: string
  error: string | null
  busy: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit()
          }}
        >
          {children}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>취소</Button>
            <Button type="submit" disabled={busy} variant={danger ? 'destructive' : 'default'}>
              {busy ? '처리 중...' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function useSubmit(onDone: () => void) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function run(fn: () => Promise<string | null>) {
    setBusy(true)
    setError(null)
    const err = await fn()
    setBusy(false)
    if (err) setError(err)
    else onDone()
  }
  return { error, busy, run, setError }
}

function CreateDialog({ brands, onClose, onDone }: { brands: BrandOption[]; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [brandIds, setBrandIds] = useState<string[]>([])
  const { error, busy, run } = useSubmit(onDone)

  return (
    <FormDialog
      title="회원 추가"
      submitLabel="추가"
      onClose={onClose}
      error={error}
      busy={busy}
      onSubmit={() => run(() => callApi('/api/admin/members', 'POST', { name, email, password, brandIds }))}
    >
      <div className="space-y-1.5">
        <Label htmlFor="m-name">이름</Label>
        <Input id="m-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="m-email">이메일</Label>
        <Input id="m-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="m-pw">초기 비밀번호 (8자 이상)</Label>
        <Input id="m-pw" type="text" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>담당 브랜드</Label>
        <BrandChecklist brands={brands} selected={brandIds} onChange={setBrandIds} />
      </div>
    </FormDialog>
  )
}

function EditDialog({
  member,
  brands,
  onClose,
  onDone,
}: {
  member: Member
  brands: BrandOption[]
  onClose: () => void
  onDone: () => void
}) {
  const [name, setName] = useState(member.name)
  const [brandIds, setBrandIds] = useState<string[]>(member.brandIds)
  const { error, busy, run } = useSubmit(onDone)

  return (
    <FormDialog
      title={`회원 편집 — ${member.email}`}
      submitLabel="저장"
      onClose={onClose}
      error={error}
      busy={busy}
      onSubmit={() => run(() => callApi(`/api/admin/members/${member.id}`, 'PATCH', { name, brandIds }))}
    >
      <div className="space-y-1.5">
        <Label htmlFor="e-name">이름</Label>
        <Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>담당 브랜드</Label>
        <BrandChecklist brands={brands} selected={brandIds} onChange={setBrandIds} />
      </div>
    </FormDialog>
  )
}

function PasswordDialog({ member, onClose, onDone }: { member: Member; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const { error, busy, run } = useSubmit(onDone)

  return (
    <FormDialog
      title={`비밀번호 재설정 — ${member.email}`}
      submitLabel="변경"
      onClose={onClose}
      error={error}
      busy={busy}
      onSubmit={() => run(() => callApi(`/api/admin/members/${member.id}/password`, 'POST', { password }))}
    >
      <div className="space-y-1.5">
        <Label htmlFor="p-pw">새 비밀번호 (8자 이상)</Label>
        <Input id="p-pw" type="text" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
    </FormDialog>
  )
}

function DeleteDialog({ member, onClose, onDone }: { member: Member; onClose: () => void; onDone: () => void }) {
  const { error, busy, run } = useSubmit(onDone)

  return (
    <FormDialog
      title="회원 삭제"
      submitLabel="삭제"
      danger
      onClose={onClose}
      error={error}
      busy={busy}
      onSubmit={() => run(() => callApi(`/api/admin/members/${member.id}`, 'DELETE'))}
    >
      <p className="text-sm">
        <b>{member.name}</b> ({member.email}) 계정을 삭제합니다. 삭제하면 로그인할 수 없고 되돌릴 수 없습니다.
      </p>
    </FormDialog>
  )
}
