/**
 * 楽曲データから「楽曲上の音域」を集計する。
 * これは「アーティストの実際の発声限界」ではなく、収録した楽曲の中で使われている音域である。
 */
import { songPeak } from '../music/keyfit'
import { mean, rangeOverlap, rangeWidthSemitones, type NoteRange } from '../music/range'
import type { Song } from './types'

export interface ArtistSongStats {
  songs: Song[]
  songCount: number
  /** 収録曲の中での最低音(曲ごとの最低音の最小値) */
  lowest: number | null
  /** 収録曲の中での最高音(地声・裏声の区別なし) */
  highest: number | null
  /** 各曲の最高音の平均(地声・裏声の区別なし。MIDIノート番号の平均なので小数) */
  averagePeak: number | null
  /** 地声最高音が判明している曲だけの集計 */
  chest: { count: number; highest: number | null; average: number | null }
  /** 裏声最高音が判明している曲だけの集計 */
  falsetto: { count: number; highest: number | null }
}

export function songsOfArtist(songs: readonly Song[], artistId: string): Song[] {
  return songs.filter((song) => song.vocalistId === artistId)
}

export function computeSongStats(songs: readonly Song[]): ArtistSongStats {
  if (songs.length === 0) {
    return {
      songs: [],
      songCount: 0,
      lowest: null,
      highest: null,
      averagePeak: null,
      chest: { count: 0, highest: null, average: null },
      falsetto: { count: 0, highest: null },
    }
  }
  const peaks = songs.map((song) => songPeak(song))
  const chestValues = songs.flatMap((song) => (song.chestHighest !== undefined ? [song.chestHighest] : []))
  const falsettoValues = songs.flatMap((song) => (song.falsettoHighest !== undefined ? [song.falsettoHighest] : []))
  return {
    songs: [...songs],
    songCount: songs.length,
    lowest: Math.min(...songs.map((song) => song.lowest)),
    highest: Math.max(...peaks),
    averagePeak: mean(peaks),
    chest: {
      count: chestValues.length,
      highest: chestValues.length > 0 ? Math.max(...chestValues) : null,
      average: chestValues.length > 0 ? mean(chestValues) : null,
    },
    falsetto: {
      count: falsettoValues.length,
      highest: falsettoValues.length > 0 ? Math.max(...falsettoValues) : null,
    },
  }
}

/** 比較に使うユーザー側の音域。 */
export interface ComparableUserRange {
  lowest: number
  chestHighest: number
  falsettoHighest?: number
}

export interface ArtistComparison {
  /** 比較に使える楽曲データがあるか */
  hasSongData: boolean
  /** あなたの最低音 − 楽曲上の最低音(半音)。負ならあなたの方が低い。 */
  lowestDiff: number | null
  /** あなたの地声最高音 − 楽曲上の最高音(半音)。負なら届かない。 */
  chestVsPeak: number | null
  /** あなたの裏声含む最高音 − 楽曲上の最高音(半音)。 */
  falsettoVsPeak: number | null
  /** あなたの地声最高音 − 各曲の最高音の平均(半音。小数)。 */
  chestVsAveragePeak: number | null
  /** 地声音域と楽曲上の音域の重なり */
  overlapChest: NoteRange | null
  /** 裏声を含む音域と楽曲上の音域の重なり */
  overlapFull: NoteRange | null
  /** 楽曲上の音域のうち、地声音域でカバーできる割合(0〜1) */
  coverageChest: number | null
  /** 楽曲上の音域のうち、裏声を含む音域でカバーできる割合(0〜1) */
  coverageFull: number | null
}

function coverage(overlap: NoteRange | null, songSpan: NoteRange): number {
  const width = rangeWidthSemitones(songSpan)
  if (width === 0) return overlap ? 1 : 0
  return overlap ? rangeWidthSemitones(overlap) / width : 0
}

export function compareWithSongStats(user: ComparableUserRange, stats: ArtistSongStats): ArtistComparison {
  if (stats.songCount === 0 || stats.lowest === null || stats.highest === null || stats.averagePeak === null) {
    return {
      hasSongData: false,
      lowestDiff: null,
      chestVsPeak: null,
      falsettoVsPeak: null,
      chestVsAveragePeak: null,
      overlapChest: null,
      overlapFull: null,
      coverageChest: null,
      coverageFull: null,
    }
  }
  const songSpan: NoteRange = { low: stats.lowest, high: stats.highest }
  const chestSpan: NoteRange = { low: user.lowest, high: user.chestHighest }
  const fullSpan: NoteRange = { low: user.lowest, high: user.falsettoHighest ?? user.chestHighest }
  const overlapChest = rangeOverlap(chestSpan, songSpan)
  const overlapFull = rangeOverlap(fullSpan, songSpan)
  return {
    hasSongData: true,
    lowestDiff: user.lowest - stats.lowest,
    chestVsPeak: user.chestHighest - stats.highest,
    falsettoVsPeak: user.falsettoHighest !== undefined ? user.falsettoHighest - stats.highest : null,
    chestVsAveragePeak: user.chestHighest - stats.averagePeak,
    overlapChest,
    overlapFull,
    coverageChest: coverage(overlapChest, songSpan),
    coverageFull: coverage(overlapFull, songSpan),
  }
}
