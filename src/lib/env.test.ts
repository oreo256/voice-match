import { describe, expect, it } from 'vitest'
import { describeMicError } from './audio/micErrors'
import { checkMicrophoneSupport, supportsToneOutput } from './env'
import { parseHash, hrefFor } from './router'

class FakeAudioContext {}

const okEnv = {
  isSecureContext: true,
  navigator: { mediaDevices: { getUserMedia: () => Promise.resolve() } },
  AudioContext: FakeAudioContext as unknown as typeof AudioContext,
}

describe('ブラウザ環境のチェック', () => {
  it('必要なAPIが揃っていれば問題なし', () => {
    expect(checkMicrophoneSupport(okEnv)).toBeNull()
    expect(supportsToneOutput(okEnv)).toBe(true)
  })

  it('HTTPSでない環境では、原因と対処方法を返す', () => {
    const error = checkMicrophoneSupport({ ...okEnv, isSecureContext: false })
    expect(error?.code).toBe('insecure-context')
    expect(error?.title).toContain('HTTPS')
    expect(error?.remedy.join()).toContain('https://')
    expect(error?.fatal).toBe(true)
  })

  it('getUserMedia が無いブラウザ', () => {
    expect(checkMicrophoneSupport({ ...okEnv, navigator: {} })?.code).toBe('no-get-user-media')
    expect(checkMicrophoneSupport({ ...okEnv, navigator: { mediaDevices: {} } })?.code).toBe('no-get-user-media')
  })

  it('Web Audio API が無いブラウザ', () => {
    const error = checkMicrophoneSupport({ ...okEnv, AudioContext: undefined })
    expect(error?.code).toBe('no-web-audio')
    expect(supportsToneOutput({ ...okEnv, AudioContext: undefined })).toBe(false)
  })

  it('古いSafariの webkitAudioContext でも動く', () => {
    expect(
      checkMicrophoneSupport({ ...okEnv, AudioContext: undefined, webkitAudioContext: FakeAudioContext as unknown as typeof AudioContext }),
    ).toBeNull()
  })
})

describe('マイクのエラーメッセージ', () => {
  const cases: Array<[string, string]> = [
    ['NotAllowedError', 'permission-denied'],
    ['SecurityError', 'permission-denied'],
    ['NotFoundError', 'no-microphone'],
    ['NotReadableError', 'microphone-busy'],
    ['NotSupportedError', 'not-supported'],
    ['OverconstrainedError', 'constraint'],
    ['AbortError', 'aborted'],
    ['SomethingElse', 'unknown'],
  ]
  for (const [name, code] of cases) {
    it(`${name} → ${code}。原因と対処方法を日本語で返す`, () => {
      const error = describeMicError(new DOMException('x', name))
      expect(error.code).toBe(code)
      expect(error.title).toMatch(/[぀-ヿ一-鿿]/)
      expect(error.cause.length).toBeGreaterThan(10)
      expect(error.remedy.length).toBeGreaterThan(0)
    })
  }

  it('Errorオブジェクト以外が投げられても落ちない', () => {
    expect(describeMicError(undefined).code).toBe('unknown')
    expect(describeMicError('文字列').code).toBe('unknown')
    expect(describeMicError({ name: 'NotAllowedError' }).code).toBe('permission-denied')
  })
})

describe('Hash ルーティング', () => {
  it('ページとパラメータを解釈する', () => {
    expect(parseHash('')).toEqual({ path: '/', params: [], notFound: false })
    expect(parseHash('#/')).toEqual({ path: '/', params: [], notFound: false })
    expect(parseHash('#/measure')).toEqual({ path: '/measure', params: [], notFound: false })
    expect(parseHash('#/result/abc-123')).toEqual({ path: '/result', params: ['abc-123'], notFound: false })
    expect(parseHash('#/songs?q=vivi')).toEqual({ path: '/songs', params: [], notFound: false })
  })

  it('知らないパスはホームにして、notFound を立てる', () => {
    expect(parseHash('#/nothing')).toEqual({ path: '/', params: [], notFound: true })
  })

  it('壊れたエスケープでも落ちない', () => {
    expect(parseHash('#/result/%E0%A4%A').params).toEqual(['%E0%A4%A'])
  })

  it('リンクを組み立てる', () => {
    expect(hrefFor('/')).toBe('#/')
    expect(hrefFor('/result', 'a b')).toBe('#/result/a%20b')
  })
})
