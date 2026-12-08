// 관리자 판정 — SUPER_ADMIN_EMAILS(쉼표 구분)에 포함된 이메일만 관리자
export function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

export function isSuperAdmin(
  email: string | null | undefined,
  raw: string | undefined = process.env.SUPER_ADMIN_EMAILS
): boolean {
  if (!email) return false
  return parseAdminEmails(raw).includes(email.trim().toLowerCase())
}
