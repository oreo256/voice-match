/**
 * 測定結果・履歴のデータ型と、保存/読込時の検証・計算。
 * 音はすべてMIDIノート番号(整数)で保持する。
 */
import type { UserRange } from '../music/keyfit'
import { rangeWidthSemitones } from '../music/range'

export const STEP_IDS = ['lowest', 'chestHighest', 'falsettoHighest', 'comfortLow', 'comfortHigh'] as const
export type StepId = (typeof STEP_IDS)[number]

/** 測定結果。各項目は独立しており、測定していなければ undefined。 */
export type MeasurementResult = Partial<Record<StepId, number>>

export interface MeasurementRecord {
  id: string
  /** 測定日時(ISO 8601)。最後に測定した項目の時刻。 */
  measuredAt: string
  result: MeasurementResult
  /** 項目ごとの測定日時(ISO 8601) */
  stepTimes: Partial<Record<StepId, string>>
}

export interface Draft {
  result: MeasurementResult
  stepTimes: Partial<Record<StepId, string>>
  /** この内容を履歴に保存済みの場合、そのレコードID */
  savedId?: string
}

export const EMPTY_DRAFT: Draft = { result: {}, stepTimes: {} }

export const EXPORT_FORMAT = 'voice-match-history'
export const EXPORT_VERSION = 1

/** 低すぎる/高すぎる値は、人の声ではあり得ないので取り込まない。 */
const MIN_MIDI = 24 // C1
const MAX_MIDI = 108 // C8

function isMidi(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_MIDI && value <= MAX_MIDI
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

export function parseResult(raw: unknown): MeasurementResult | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const source = raw as Record<string, unknown>
  const result: MeasurementResult = {}
  for (const id of STEP_IDS) {
    const value = source[id]
    if (value === undefined || value === null) continue
    if (!isMidi(value)) return null
    result[id] = value
  }
  return result
}

function parseStepTimes(raw: unknown): MeasurementRecord['stepTimes'] {
  const times: MeasurementRecord['stepTimes'] = {}
  if (typeof raw !== 'object' || raw === null) return times
  const source = raw as Record<string, unknown>
  for (const id of STEP_IDS) {
    const value = source[id]
    if (isIsoDate(value)) times[id] = value
  }
  return times
}

/** 1件分を検証して返す。不正なら null。 */
export function parseRecord(raw: unknown): MeasurementRecord | null {
  if (typeof raw !== 'object' || raw === null) return null
  const source = raw as Record<string, unknown>
  if (typeof source.id !== 'string' || source.id === '' || !isIsoDate(source.measuredAt)) return null
  const result = parseResult(source.result)
  if (!result || Object.keys(result).length === 0) return null
  return {
    id: source.id,
    measuredAt: source.measuredAt,
    result,
    stepTimes: parseStepTimes(source.stepTimes),
  }
}

export function parseRecords(raw: unknown): MeasurementRecord[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    const record = parseRecord(item)
    return record ? [record] : []
  })
}

export function parseDraft(raw: unknown): Draft {
  if (typeof raw !== 'object' || raw === null) return EMPTY_DRAFT
  const source = raw as Record<string, unknown>
  const result = parseResult(source.result)
  if (!result) return EMPTY_DRAFT
  return {
    result,
    stepTimes: parseStepTimes(source.stepTimes),
    savedId: typeof source.savedId === 'string' ? source.savedId : undefined,
  }
}

/** 履歴のエクスポート(JSON文字列)。 */
export function serializeHistory(records: readonly MeasurementRecord[], now = new Date()): string {
  return JSON.stringify(
    { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: now.toISOString(), records },
    null,
    2,
  )
}

export type ImportResult =
  | { ok: true; records: MeasurementRecord[]; skipped: number }
  | { ok: false; message: string }

/** エクスポートしたJSONの検証。壊れたデータは取り込まず、理由を返す。 */
export function parseHistoryExport(text: string): ImportResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, message: 'JSONとして読み込めませんでした。Voice Matchでエクスポートしたファイルを選んでください。' }
  }
  if (typeof json !== 'object' || json === null) {
    return { ok: false, message: 'ファイルの形式が正しくありません。' }
  }
  const body = json as Record<string, unknown>
  if (body.format !== EXPORT_FORMAT) {
    return { ok: false, message: 'Voice Matchの履歴ファイルではありません。' }
  }
  if (typeof body.version !== 'number' || body.version > EXPORT_VERSION) {
    return { ok: false, message: 'このファイルは新しいバージョンのVoice Matchで作られているため、読み込めません。' }
  }
  if (!Array.isArray(body.records)) {
    return { ok: false, message: '履歴データ(records)が見つかりません。' }
  }
  const records = parseRecords(body.records)
  return { ok: true, records, skipped: body.records.length - records.length }
}

/** 同じIDは既存を優先してマージし、新しい順に並べる。 */
export function mergeRecords(
  existing: readonly MeasurementRecord[],
  incoming: readonly MeasurementRecord[],
): { merged: MeasurementRecord[]; added: number } {
  const known = new Set(existing.map((record) => record.id))
  const fresh = incoming.filter((record) => !known.has(record.id))
  const merged = [...existing, ...fresh].sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))
  return { merged, added: fresh.length }
}

/** 最後に測定した項目の時刻を測定日時とする。 */
export function latestStepTime(stepTimes: MeasurementRecord['stepTimes'], fallback: string): string {
  const times = Object.values(stepTimes).filter((value): value is string => value !== undefined)
  if (times.length === 0) return fallback
  return times.reduce((latest, current) => (Date.parse(current) > Date.parse(latest) ? current : latest))
}

/** 判定・比較に使えるユーザー音域(地声の最低音・最高音が揃っているときだけ)。 */
export function toUserRange(result: MeasurementResult): UserRange | null {
  if (result.lowest === undefined || result.chestHighest === undefined) return null
  return {
    lowest: result.lowest,
    chestHighest: result.chestHighest,
    falsettoHighest: result.falsettoHighest,
    comfortLow: result.comfortLow,
    comfortHigh: result.comfortHigh,
  }
}

export interface RecordSummary {
  chestWidth: number | null
  fullWidth: number | null
  comfortWidth: number | null
}

/** 音域幅(半音数)の集計。 */
export function summarize(result: MeasurementResult): RecordSummary {
  const { lowest, chestHighest, falsettoHighest, comfortLow, comfortHigh } = result
  // 裏声を含めた最高音(裏声が地声より低く測定された場合は、高い方を採用)
  const highestOverall = Math.max(chestHighest ?? Number.NEGATIVE_INFINITY, falsettoHighest ?? Number.NEGATIVE_INFINITY)
  return {
    chestWidth: lowest !== undefined && chestHighest !== undefined ? rangeWidthSemitones({ low: lowest, high: chestHighest }) : null,
    fullWidth:
      lowest !== undefined && Number.isFinite(highestOverall)
        ? rangeWidthSemitones({ low: lowest, high: highestOverall })
        : null,
    comfortWidth:
      comfortLow !== undefined && comfortHigh !== undefined
        ? rangeWidthSemitones({ low: comfortLow, high: comfortHigh })
        : null,
  }
}

/** 整合性の警告(測定項目の矛盾)。保存はできるが、確認を促す。 */
export function validateResult(result: MeasurementResult): string[] {
  const warnings: string[] = []
  const { lowest, chestHighest, falsettoHighest, comfortLow, comfortHigh } = result
  if (lowest !== undefined && chestHighest !== undefined && chestHighest < lowest) {
    warnings.push('地声の最高音が最低音より低くなっています。どちらかを測定し直してください。')
  }
  if (chestHighest !== undefined && falsettoHighest !== undefined && falsettoHighest < chestHighest) {
    warnings.push('裏声の最高音が地声の最高音より低くなっています。裏声の最高音は、地声より高い音まで測定してください。')
  }
  if (comfortLow !== undefined && lowest !== undefined && comfortLow < lowest) {
    warnings.push('無理なく歌える最低音が、地声の最低音より低くなっています。')
  }
  if (comfortHigh !== undefined && chestHighest !== undefined && comfortHigh > Math.max(chestHighest, falsettoHighest ?? 0)) {
    warnings.push('無理なく歌える最高音が、測定した最高音より高くなっています。')
  }
  if (comfortLow !== undefined && comfortHigh !== undefined && comfortHigh < comfortLow) {
    warnings.push('無理なく歌える最高音が最低音より低くなっています。')
  }
  return warnings
}

export function createRecordId(now = Date.now(), random = Math.random): string {
  return `${now.toString(36)}-${Math.floor(random() * 0x100000000).toString(36)}`
}
