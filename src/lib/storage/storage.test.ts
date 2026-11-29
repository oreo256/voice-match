import { describe, expect, it } from 'vitest'
import {
  EXPORT_FORMAT,
  createRecordId,
  latestStepTime,
  mergeRecords,
  parseDraft,
  parseHistoryExport,
  parseRecord,
  serializeHistory,
  summarize,
  toUserRange,
  validateResult,
  type MeasurementRecord,
} from './records'
import { createSafeStorage } from './safeStorage'

const record = (id: string, at: string, result: MeasurementRecord['result'] = { lowest: 45, chestHighest: 69 }): MeasurementRecord => ({
  id,
  measuredAt: at,
  result,
  stepTimes: { lowest: at },
})

describe('localStorage が使えない環境への対応', () => {
  it('使える環境では localStorage に読み書きする', () => {
    const backing = new Map<string, string>()
    const storage = createSafeStorage(
      () =>
        ({
          getItem: (k: string) => backing.get(k) ?? null,
          setItem: (k: string, v: string) => void backing.set(k, v),
          removeItem: (k: string) => void backing.delete(k),
        }) as unknown as Storage,
    )
    expect(storage.available).toBe(true)
    expect(storage.set('k', 'v')).toBe(true)
    expect(backing.get('k')).toBe('v')
    expect(storage.get('k')).toBe('v')
    storage.remove('k')
    expect(storage.get('k')).toBeNull()
  })

  it('localStorage へのアクセスが例外を投げても、メモリ保存に切り替えて動く', () => {
    const storage = createSafeStorage(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(storage.available).toBe(false)
    expect(storage.set('k', 'v')).toBe(false)
    expect(storage.get('k')).toBe('v') // このタブの間だけ保持される
    storage.remove('k')
    expect(storage.get('k')).toBeNull()
  })

  it('書き込みが失敗する(容量超過など)場合も、例外にせず false を返す', () => {
    let writes = 0
    const storage = createSafeStorage(
      () =>
        ({
          getItem: () => null,
          setItem: () => {
            writes++
            // 動作確認の書き込みだけ成功させ、その後は失敗させる
            if (writes > 1) throw new DOMException('quota', 'QuotaExceededError')
          },
          removeItem: () => undefined,
        }) as unknown as Storage,
    )
    expect(storage.available).toBe(true)
    expect(storage.set('k', 'v')).toBe(false)
    expect(storage.get('k')).toBeNull() // 本物の localStorage には入っていない
  })

  it('localStorage が undefined でも動く', () => {
    expect(createSafeStorage(() => undefined).available).toBe(false)
  })
})

describe('履歴のエクスポート・インポート', () => {
  const records = [record('a', '2026-11-01T00:00:00.000Z'), record('b', '2026-11-20T00:00:00.000Z', { lowest: 43, chestHighest: 70, falsettoHighest: 77 })]

  it('エクスポート → インポートで元に戻る', () => {
    const text = serializeHistory(records, new Date('2026-11-29T00:00:00Z'))
    const parsed = JSON.parse(text)
    expect(parsed.format).toBe(EXPORT_FORMAT)
    expect(parsed.exportedAt).toBe('2026-11-29T00:00:00.000Z')
    const result = parseHistoryExport(text)
    expect(result).toEqual({ ok: true, records, skipped: 0 })
  })

  it('JSONでないファイルはエラーにする', () => {
    const result = parseHistoryExport('これはJSONではありません')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain('JSON')
  })

  it('別のアプリのJSONや、新しすぎるバージョンは取り込まない', () => {
    expect(parseHistoryExport('{"format":"other","version":1,"records":[]}').ok).toBe(false)
    expect(parseHistoryExport(`{"format":"${EXPORT_FORMAT}","version":99,"records":[]}`).ok).toBe(false)
    expect(parseHistoryExport(`{"format":"${EXPORT_FORMAT}","version":1}`).ok).toBe(false)
    expect(parseHistoryExport('null').ok).toBe(false)
  })

  it('壊れたレコードだけをスキップして、残りは取り込む', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT,
      version: 1,
      records: [
        records[0],
        { id: 'x', measuredAt: 'いつか', result: { lowest: 45 } }, // 日付が不正
        { id: 'y', measuredAt: '2026-11-01T00:00:00Z', result: { lowest: 5 } }, // 人の声ではあり得ない音(MIDI 5)
        { id: 'z', measuredAt: '2026-11-01T00:00:00Z', result: {} }, // 空
        'ゴミ',
      ],
    })
    const result = parseHistoryExport(text)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.records.map((r) => r.id)).toEqual(['a'])
      expect(result.skipped).toBe(4)
    }
  })

  it('同じIDは重複して追加せず、新しい順に並べる', () => {
    const { merged, added } = mergeRecords([records[0]], [records[0], records[1]])
    expect(added).toBe(1)
    expect(merged.map((r) => r.id)).toEqual(['b', 'a'])
  })

  it('レコードの検証: 小数や範囲外のMIDI値は拒否する', () => {
    expect(parseRecord({ id: 'a', measuredAt: '2026-11-01T00:00:00Z', result: { lowest: 45.5 } })).toBeNull()
    expect(parseRecord({ id: 'a', measuredAt: '2026-11-01T00:00:00Z', result: { lowest: 200 } })).toBeNull()
    expect(parseRecord({ id: '', measuredAt: '2026-11-01T00:00:00Z', result: { lowest: 45 } })).toBeNull()
    expect(parseRecord({ id: 'a', measuredAt: '2026-11-01T00:00:00Z', result: { lowest: 45 } })).not.toBeNull()
  })

  it('壊れた下書きは空として扱う', () => {
    expect(parseDraft('x').result).toEqual({})
    expect(parseDraft({ result: { lowest: 'a' } }).result).toEqual({})
    expect(parseDraft({ result: { lowest: 45 }, stepTimes: {} }).result).toEqual({ lowest: 45 })
  })

  it('IDは重複しにくい', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createRecordId()))
    expect(ids.size).toBe(200)
  })
})

describe('測定結果の集計と検証', () => {
  it('音域幅(地声・裏声を含む・無理なく歌える)', () => {
    const summary = summarize({ lowest: 40, chestHighest: 69, falsettoHighest: 76, comfortLow: 45, comfortHigh: 64 })
    expect(summary).toEqual({ chestWidth: 29, fullWidth: 36, comfortWidth: 19 })
  })

  it('未測定の項目は null', () => {
    expect(summarize({ lowest: 40 })).toEqual({ chestWidth: null, fullWidth: null, comfortWidth: null })
    expect(summarize({ lowest: 40, chestHighest: 60 }).fullWidth).toBe(20) // 裏声なしなら地声までの幅
  })

  it('比較・判定に使う音域は、地声の最低音と最高音が揃っているときだけ作れる', () => {
    expect(toUserRange({ lowest: 40 })).toBeNull()
    expect(toUserRange({ chestHighest: 69 })).toBeNull()
    expect(toUserRange({ lowest: 40, chestHighest: 69, falsettoHighest: 75 })).toMatchObject({ lowest: 40, chestHighest: 69, falsettoHighest: 75 })
  })

  it('測定項目の矛盾を警告する', () => {
    expect(validateResult({ lowest: 40, chestHighest: 69, falsettoHighest: 75 })).toEqual([])
    expect(validateResult({ lowest: 60, chestHighest: 50 }).join()).toContain('地声の最高音が最低音より低く')
    expect(validateResult({ chestHighest: 69, falsettoHighest: 65 }).join()).toContain('裏声の最高音が地声の最高音より低く')
    expect(validateResult({ lowest: 45, comfortLow: 40 }).join()).toContain('無理なく歌える最低音')
    expect(validateResult({ chestHighest: 69, comfortHigh: 72 }).join()).toContain('無理なく歌える最高音')
  })

  it('測定日時は、最後に測定した項目の時刻', () => {
    expect(latestStepTime({ lowest: '2026-11-01T00:00:00Z', chestHighest: '2026-11-03T00:00:00Z' }, 'x')).toBe('2026-11-03T00:00:00Z')
    expect(latestStepTime({}, 'fallback')).toBe('fallback')
  })
})
