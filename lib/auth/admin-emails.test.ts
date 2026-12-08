import { describe, it, expect } from 'vitest'
import { parseAdminEmails, isSuperAdmin } from './admin-emails'

describe('admin emails', () => {
  it('공백/대소문자/빈 항목 정리', () => {
    expect(parseAdminEmails(' SSAKWON@kbh.kr , ,b@x.com')).toEqual(['ssakwon@kbh.kr', 'b@x.com'])
  })
  it('미설정/빈 값이면 아무도 관리자 아님', () => {
    expect(parseAdminEmails(undefined)).toEqual([])
    expect(isSuperAdmin('ssakwon@kbh.kr', '')).toBe(false)
  })
  it('대소문자 무시 매칭', () => {
    expect(isSuperAdmin('SsaKwon@KBH.kr', 'ssakwon@kbh.kr')).toBe(true)
    expect(isSuperAdmin('psy@kbh.kr', 'ssakwon@kbh.kr')).toBe(false)
    expect(isSuperAdmin(null, 'ssakwon@kbh.kr')).toBe(false)
  })
})
