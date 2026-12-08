import { describe, it, expect } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { decodeBody } = require('./http-body.js')

describe('decodeBody — 한글이 조각 경계에서 나뉘어도 깨지지 않음', () => {
  it('3바이트 한글을 바이트 중간에서 자른 조각들', () => {
    const text = JSON.stringify({ inflowPath: '네이버페이>홈(네이버쇼핑)', productName: '팔레오 고칼슘 산양유 프로틴' })
    const buf = Buffer.from(text, 'utf8')
    // 1바이트씩 쪼개면 거의 모든 한글이 경계에 걸림
    const chunks = Array.from(buf, (b) => Buffer.from([b]))
    expect(decodeBody(chunks)).toBe(text)
    expect(decodeBody(chunks)).not.toContain('�')
  })
  it('빈 응답', () => {
    expect(decodeBody([])).toBe('')
  })
})
