/**
 * JSONデータ(音名を文字列で記述)を検証して、型付きのデータへ変換する。
 * データの追加ミスは読み込み時に具体的なエラーメッセージで気付けるようにする。
 */
import { parseNoteName } from '../music/notes'
import type { ActualLimits, Artist, DataQuality, Song, Source } from './types'

export class DataValidationError extends Error {
  constructor(path: string, message: string) {
    super(`[データ形式エラー] ${path}: ${message}`)
    this.name = 'DataValidationError'
  }
}

type Json = Record<string, unknown>

function asObject(value: unknown, path: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new DataValidationError(path, 'オブジェクトである必要があります')
  }
  return value as Json
}

function asString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DataValidationError(path, '空でない文字列である必要があります')
  }
  return value
}

function asOptionalString(value: unknown, path: string): string | undefined {
  if (value === undefined || value === null) return undefined
  return asString(value, path)
}

function asStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) throw new DataValidationError(path, '配列である必要があります')
  return value.map((item, index) => asString(item, `${path}[${index}]`))
}

function asDate(value: unknown, path: string): string {
  const text = asString(value, path)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text))) {
    throw new DataValidationError(path, `日付は YYYY-MM-DD 形式で指定してください(値: ${text})`)
  }
  return text
}

function asUrl(value: unknown, path: string): string {
  const text = asString(value, path)
  if (!/^https?:\/\//.test(text)) {
    throw new DataValidationError(path, `URLは http(s):// で始めてください(値: ${text})`)
  }
  return text
}

function asNote(value: unknown, path: string): number {
  const text = asString(value, path)
  const midi = parseNoteName(text)
  if (midi === null) {
    throw new DataValidationError(path, `音名として解釈できません。"F#4" や "mid2F#" の形式で指定してください(値: ${text})`)
  }
  return midi
}

function asOptionalNote(value: unknown, path: string): number | undefined {
  if (value === undefined || value === null) return undefined
  return asNote(value, path)
}

function asNullableNote(value: unknown, path: string): number | null {
  if (value === undefined || value === null) return null
  return asNote(value, path)
}

function parseSources(value: unknown, path: string): Source[] {
  if (!Array.isArray(value)) throw new DataValidationError(path, '配列である必要があります')
  return value.map((item, index) => {
    const obj = asObject(item, `${path}[${index}]`)
    return {
      label: asString(obj.label, `${path}[${index}].label`),
      url: asUrl(obj.url, `${path}[${index}].url`),
      note: asOptionalString(obj.note, `${path}[${index}].note`),
    }
  })
}

function parseActualLimits(value: unknown, path: string): ActualLimits {
  const obj = asObject(value, path)
  const limits: ActualLimits = {
    lowest: asNullableNote(obj.lowest, `${path}.lowest`),
    chestHighest: asNullableNote(obj.chestHighest, `${path}.chestHighest`),
    falsettoHighest: asNullableNote(obj.falsettoHighest, `${path}.falsettoHighest`),
    sources: parseSources(obj.sources ?? [], `${path}.sources`),
  }
  const hasValue = limits.lowest !== null || limits.chestHighest !== null || limits.falsettoHighest !== null
  if (hasValue && limits.sources.length === 0) {
    throw new DataValidationError(path, '値を入れる場合は、出典(sources)を必ず指定してください(推測で埋めない)')
  }
  return limits
}

export function parseArtist(raw: unknown, path = 'artist'): Artist {
  const obj = asObject(raw, path)
  return {
    id: asString(obj.id, `${path}.id`),
    name: asString(obj.name, `${path}.name`),
    group: asOptionalString(obj.group, `${path}.group`) ?? null,
    creditedNames: asStringArray(obj.creditedNames, `${path}.creditedNames`),
    actualLimits: parseActualLimits(obj.actualLimits, `${path}.actualLimits`),
    sources: parseSources(obj.sources, `${path}.sources`),
    notes: asStringArray(obj.notes ?? [], `${path}.notes`),
    researchedAt: asDate(obj.researchedAt, `${path}.researchedAt`),
  }
}

const QUALITIES: readonly DataQuality[] = ['supervised', 'partial', 'analysis']

export function parseSong(raw: unknown, path = 'song'): Song {
  const obj = asObject(raw, path)
  const quality = asString(obj.quality, `${path}.quality`) as DataQuality
  if (!QUALITIES.includes(quality)) {
    throw new DataValidationError(`${path}.quality`, `supervised / partial / analysis のいずれかを指定してください(値: ${quality})`)
  }

  const song: Song = {
    id: asString(obj.id, `${path}.id`),
    title: asString(obj.title, `${path}.title`),
    artist: asString(obj.artist, `${path}.artist`),
    vocalistId: asOptionalString(obj.vocalistId, `${path}.vocalistId`),
    vocalNote: asOptionalString(obj.vocalNote, `${path}.vocalNote`),
    lowest: asNote(obj.lowest, `${path}.lowest`),
    chestHighest: asOptionalNote(obj.chestHighest, `${path}.chestHighest`),
    falsettoHighest: asOptionalNote(obj.falsettoHighest, `${path}.falsettoHighest`),
    highest: asOptionalNote(obj.highest, `${path}.highest`),
    quality,
    sourceUrl: asUrl(obj.sourceUrl, `${path}.sourceUrl`),
    note: asOptionalString(obj.note, `${path}.note`),
    researchedAt: asDate(obj.researchedAt, `${path}.researchedAt`),
  }

  const tops = [song.chestHighest, song.falsettoHighest, song.highest].filter((v): v is number => v !== undefined)
  if (tops.length === 0) {
    throw new DataValidationError(path, 'chestHighest / falsettoHighest / highest のいずれかが必要です')
  }
  if (tops.some((top) => top < song.lowest)) {
    throw new DataValidationError(path, `最高音が最低音より低くなっています(${song.title})`)
  }
  if (
    song.chestHighest !== undefined &&
    song.falsettoHighest !== undefined &&
    song.falsettoHighest < song.chestHighest
  ) {
    throw new DataValidationError(path, `裏声最高音が地声最高音より低くなっています(${song.title})`)
  }
  return song
}

/** 配列全体を検証し、ID重複と参照切れも検出する。 */
export function parseCatalog(rawArtists: unknown, rawSongs: unknown[]): { artists: Artist[]; songs: Song[] } {
  if (!Array.isArray(rawArtists)) throw new DataValidationError('artists', '配列である必要があります')
  const artists = rawArtists.map((item, index) => parseArtist(item, `artists[${index}]`))
  const songs = rawSongs.map((item, index) => parseSong(item, `songs[${index}]`))

  const artistIds = new Set<string>()
  for (const artist of artists) {
    if (artistIds.has(artist.id)) throw new DataValidationError('artists', `IDが重複しています: ${artist.id}`)
    artistIds.add(artist.id)
  }
  const songIds = new Set<string>()
  for (const song of songs) {
    if (songIds.has(song.id)) throw new DataValidationError('songs', `IDが重複しています: ${song.id}`)
    songIds.add(song.id)
    if (song.vocalistId !== undefined && !artistIds.has(song.vocalistId)) {
      throw new DataValidationError('songs', `${song.title}: vocalistId "${song.vocalistId}" に対応するアーティストがありません`)
    }
  }
  return { artists, songs }
}
