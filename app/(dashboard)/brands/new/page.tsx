import { redirect } from 'next/navigation'
import { getIsSuperAdmin } from '@/lib/auth/guards'
import { NewBrandForm } from '@/components/brands/new-brand-form'

// 브랜드 추가는 관리자 전용
export default async function NewBrandPage() {
  const { isAdmin } = await getIsSuperAdmin()
  if (!isAdmin) redirect('/brands')
  return <NewBrandForm />
}
