import { describe, it, expect } from 'vitest'
import { validateNewMember, validatePassword, validateBrandIds, diffBrandIds, deleteBlockReason, displayName } from './rules'

const A = 'aaaaaaaa-0000-0000-0000-000000000001'
const B = 'bbbbbbbb-0000-0000-0000-000000000002'

describe('validatePassword', () => {
  it('8자 미만 거부', () => {
    expect(validatePassword('1234567')).toBe('비밀번호는 8자 이상이어야 합니다.')
    expect(validatePassword('12345678')).toBeNull()
    expect(validatePassword(undefined)).toBe('비밀번호는 8자 이상이어야 합니다.')
  })
})

describe('validateNewMember', () => {
  it('정상 입력은 이메일 소문자·trim', () => {
    const r = validateNewMember({ email: ' New@KBH.kr ', name: ' 김담당 ', password: '12345678', brandIds: [A] })
    expect(r).toEqual({ ok: true, value: { email: 'new@kbh.kr', name: '김담당', password: '12345678', brandIds: [A] } })
  })
  it('이메일 형식 오류', () => {
    expect(validateNewMember({ email: 'nope', name: 'x', password: '12345678', brandIds: [] }))
      .toEqual({ ok: false, error: '이메일 형식이 올바르지 않습니다' })
  })
  it('이름 빈 값 오류', () => {
    expect(validateNewMember({ email: 'a@b.com', name: '  ', password: '12345678', brandIds: [] }))
      .toEqual({ ok: false, error: '이름을 입력해주세요' })
  })
  it('비밀번호 짧음', () => {
    expect(validateNewMember({ email: 'a@b.com', name: 'x', password: '123', brandIds: [] }))
      .toEqual({ ok: false, error: '비밀번호는 8자 이상이어야 합니다.' })
  })
})

describe('validateBrandIds', () => {
  it('알 수 없는 id 거부', () => {
    expect(validateBrandIds([A, 'zzz'], [A, B])).toEqual({ ok: false, error: '존재하지 않는 브랜드가 포함되어 있습니다' })
  })
  it('중복 제거, 배열 아니면 거부', () => {
    expect(validateBrandIds([A, A, B], [A, B])).toEqual({ ok: true, value: [A, B] })
    expect(validateBrandIds('x', [A])).toEqual({ ok: false, error: 'brandIds는 배열이어야 합니다' })
    expect(validateBrandIds([], [A])).toEqual({ ok: true, value: [] })
  })
})

describe('diffBrandIds', () => {
  it('추가/삭제 계산', () => {
    expect(diffBrandIds([A], [B])).toEqual({ add: [B], remove: [A] })
    expect(diffBrandIds([A, B], [A, B])).toEqual({ add: [], remove: [] })
  })
})

describe('deleteBlockReason', () => {
  const admins = 'ssakwon@kbh.kr'
  it('자기 자신', () => {
    expect(deleteBlockReason({ id: 'u1', email: 'x@y.com', ownedBrandCount: 0 }, 'u1', admins)).toBe('자기 자신은 삭제할 수 없습니다')
  })
  it('관리자 계정', () => {
    expect(deleteBlockReason({ id: 'u2', email: 'SSAKWON@kbh.kr', ownedBrandCount: 0 }, 'u1', admins)).toBe('관리자 계정은 삭제할 수 없습니다')
  })
  it('브랜드 소유자', () => {
    expect(deleteBlockReason({ id: 'u3', email: 'd@kbh.kr', ownedBrandCount: 2 }, 'u1', admins)).toBe('브랜드를 소유한 계정은 삭제할 수 없습니다')
  })
  it('일반 담당자는 허용', () => {
    expect(deleteBlockReason({ id: 'u4', email: 'p@kbh.kr', ownedBrandCount: 0 }, 'u1', admins)).toBeNull()
  })
})

describe('displayName', () => {
  it('이름 없으면 이메일 앞부분', () => {
    expect(displayName(null, 'ceo@kbh.kr')).toBe('ceo')
    expect(displayName(' 백승연 ', 'psy@kbh.kr')).toBe('백승연')
  })
})
