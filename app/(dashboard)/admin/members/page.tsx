import { redirect } from 'next/navigation'
import { getIsSuperAdmin } from '@/lib/auth/guards'
import { listMembers } from '@/lib/members/service'
import { MembersManager } from '@/components/admin/members-manager'

export const dynamic = 'force-dynamic'

export default async function MembersPage() {
  const { user, isAdmin } = await getIsSuperAdmin()
  if (!user || !isAdmin) redirect('/brands')

  const { members, brands } = await listMembers()
  return (
    <div className="p-4 md:p-6">
      <MembersManager initialMembers={members} brands={brands} currentUserId={user.id} />
    </div>
  )
}
