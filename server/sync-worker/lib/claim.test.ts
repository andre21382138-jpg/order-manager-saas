import { describe, it, expect } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { pickClaimDate } = require('./claim.js')

describe('pickClaimDate — 스마트스토어 취소/반품 완료일(KST yyyy-mm-dd)', () => {
  it('취소 완료일', () => {
    expect(pickClaimDate({ currentClaim: { cancel: { cancelCompletedDate: '2026-12-01T12:21:16.508+09:00', claimRequestDate: '2026-11-30T23:00:00.000+09:00' } } })).toBe('2026-12-01')
  })
  it('반품 완료일', () => {
    expect(pickClaimDate({ currentClaim: { return: { returnCompletedDate: '2026-12-05T10:00:00.000+09:00' } } })).toBe('2026-12-05')
  })
  it('완료일이 없으면 completedClaims 처리일 → 요청일 순', () => {
    expect(pickClaimDate({ completedClaims: [{ claimCompleteOperationDate: '2026-12-03T09:00:00.000+09:00' }] })).toBe('2026-12-03')
    expect(pickClaimDate({ currentClaim: { cancel: { claimRequestDate: '2026-12-02T09:00:00.000+09:00' } } })).toBe('2026-12-02')
  })
  it('정보 없으면 null', () => {
    expect(pickClaimDate({})).toBeNull()
    expect(pickClaimDate(undefined)).toBeNull()
  })
})
