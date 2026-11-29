/**
 * 音域(最低音〜最高音)に関する計算。音はすべてMIDIノート番号(半音=1)で扱う。
 */

export interface NoteRange {
  low: number
  high: number
}

/** 2つの音の距離(半音数)。b が a より高ければ正。 */
export function semitoneDistance(from: number, to: number): number {
  return to - from
}

/** 音域の幅(半音数)。最低音と最高音が同じなら 0。 */
export function rangeWidthSemitones(range: NoteRange): number {
  return range.high - range.low
}

/** 半音数 → オクターブ数(小数)。12半音 = 1オクターブ。 */
export function semitonesToOctaves(semitones: number): number {
  return semitones / 12
}

/** 半音数を「1オクターブと5半音」のように読みやすく整形する。 */
export function formatSpan(semitones: number): string {
  const abs = Math.abs(semitones)
  const octaves = Math.floor(abs / 12)
  const rest = abs % 12
  if (octaves === 0) return `${rest}半音`
  if (rest === 0) return `${octaves}オクターブ`
  return `${octaves}オクターブと${rest}半音`
}

/** 音域の幅を「25半音(2.08オクターブ)」の形式にする。 */
export function formatWidth(range: NoteRange): string {
  const semitones = rangeWidthSemitones(range)
  return `${semitones}半音(${semitonesToOctaves(semitones).toFixed(2)}オクターブ)`
}

/** 2つの音域の重なり。重ならなければ null。1音だけ接する場合は幅0の音域を返す。 */
export function rangeOverlap(a: NoteRange, b: NoteRange): NoteRange | null {
  const low = Math.max(a.low, b.low)
  const high = Math.min(a.high, b.high)
  return low <= high ? { low, high } : null
}

/** 音域全体をキー変更(半音単位)で移調する。 */
export function transposeRange(range: NoteRange, shift: number): NoteRange {
  return { low: range.low + shift, high: range.high + shift }
}

/** 音域 a が音域 b にすっぽり収まっているか。 */
export function isWithin(inner: NoteRange, outer: NoteRange): boolean {
  return inner.low >= outer.low && inner.high <= outer.high
}

/** 「+3」「-2」「±0」のような符号付き半音表記。 */
export function formatSigned(value: number, unit = ''): string {
  if (value === 0) return `±0${unit}`
  return `${value > 0 ? '+' : '−'}${Math.abs(value)}${unit}`
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  const sorted = [...values].sort((x, y) => x - y)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
