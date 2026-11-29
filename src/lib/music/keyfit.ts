/**
 * カラオケのキー変更による音域適合の判定。
 *
 * キーを k 半音変えると、曲の最低音も最高音も同時に k 半音動く。
 * そのため「最高音が届かないから下げる」と最低音が下回ってしまうことがある。
 * 曲の各音が許容範囲に収まる k は、制約ごとに作る区間 [kMin, kMax] の共通部分になる。
 *   最低音:  song.low + k >= user.low   →  k >= user.low - song.low
 *   最高音:  song.high + k <= user.high →  k <= user.high - song.high
 * 共通部分が空なら、どのキーでも収まらない(曲の音域幅 > 歌える音域幅)。
 *
 * 音域に収まることと、実際の歌いやすさ(音圧・テンポ・息継ぎなど)は別物なので、
 * 結果はあくまで音域上の目安である。
 */
import type { NoteRange } from './range'

export type JudgeBasis = 'chest' | 'falsetto' | 'comfortable'

export const JUDGE_BASIS_LABELS: Readonly<Record<JudgeBasis, string>> = {
  chest: '地声の音域',
  falsetto: '裏声を含む音域',
  comfortable: '無理なく歌える音域',
}

/** 判定に使うユーザーの音域(MIDIノート番号)。 */
export interface UserRange {
  /** 地声の最低音 */
  lowest: number
  /** 地声の最高音 */
  chestHighest: number
  /** 裏声の最高音(未測定なら undefined) */
  falsettoHighest?: number
  /** 無理なく歌える最低音(任意) */
  comfortLow?: number
  /** 無理なく歌える最高音(任意) */
  comfortHigh?: number
}

/** 判定に使う楽曲の音域(MIDIノート番号)。 */
export interface SongRange {
  lowest: number
  /** 地声の最高音(判明している場合のみ) */
  chestHighest?: number
  /** 裏声の最高音(判明している場合のみ) */
  falsettoHighest?: number
  /** 地声・裏声を区別しない最高音(自動解析データなど) */
  highest?: number
}

/** 判定に使う制約。lowerBound は「この音以上」、upperBound は「この音以下」。 */
interface Constraint {
  kind: 'lower' | 'upper'
  /** 楽曲側の音 */
  song: number
  /** ユーザー側の限界 */
  limit: number
}

export type KeyFitStatus = 'original' | 'shift' | 'impossible'

export interface KeyFitResult {
  basis: JudgeBasis
  status: KeyFitStatus
  /** 原キーからの変更(半音)。収まるキーが無ければ null。0 なら原キーでOK。 */
  bestShift: number | null
  /** 収まるキー変更の範囲(半音)。収まるキーが無ければ null。 */
  feasible: { min: number; max: number } | null
  /** 原キーで、低音が歌える音域の中に収まっているか。 */
  lowOk: boolean
  /** 原キーで、高音が歌える音域の中に収まっているか。 */
  highOk: boolean
  /** 原キーの最低音と下限の差(半音)。負なら下回っている。 */
  lowMargin: number
  /** 原キーの最高音と上限の差(半音)。負なら超えている。 */
  highMargin: number
  /** どのキーでも収まらない場合に、音域幅が何半音足りないか。 */
  widthShortfall: number
  /** 判定に使った曲側の音域(最低音〜最高音) */
  songSpan: NoteRange
  /** 判定に使ったユーザー側の音域 */
  userSpan: NoteRange
  /** 判定の前提・注意(日本語) */
  assumptions: string[]
}

function maxDefined(values: ReadonlyArray<number | undefined>): number | undefined {
  const defined = values.filter((value): value is number => value !== undefined)
  return defined.length > 0 ? Math.max(...defined) : undefined
}

/** 曲全体の最高音(地声・裏声・区別なしのうち最大)。 */
export function songPeak(song: SongRange): number {
  return maxDefined([song.chestHighest, song.falsettoHighest, song.highest]) ?? song.lowest
}

interface BuiltConstraints {
  constraints: Constraint[]
  songSpan: NoteRange
  userSpan: NoteRange
  assumptions: string[]
}

function buildConstraints(song: SongRange, user: UserRange, basis: JudgeBasis): BuiltConstraints {
  const assumptions: string[] = []
  const constraints: Constraint[] = []

  if (basis === 'chest') {
    constraints.push({ kind: 'lower', song: song.lowest, limit: user.lowest })
    const chestTop = song.chestHighest ?? song.highest
    if (song.chestHighest === undefined && song.highest !== undefined) {
      assumptions.push(
        '曲データは地声と裏声を区別していないため、最高音を地声で歌うものとして判定しています。裏声で歌う部分なら、実際はもう少し余裕があります。',
      )
    }
    if (chestTop !== undefined) {
      constraints.push({ kind: 'upper', song: chestTop, limit: user.chestHighest })
    }
    if (song.falsettoHighest !== undefined) {
      if (user.falsettoHighest !== undefined) {
        constraints.push({ kind: 'upper', song: song.falsettoHighest, limit: user.falsettoHighest })
      } else {
        assumptions.push('裏声の最高音が未測定のため、この曲の裏声パートは判定に含めていません。')
      }
    }
    const top = chestTop ?? song.falsettoHighest ?? song.lowest
    return {
      constraints,
      songSpan: { low: song.lowest, high: top },
      userSpan: { low: user.lowest, high: user.chestHighest },
      assumptions,
    }
  }

  if (basis === 'falsetto') {
    const peak = songPeak(song)
    const limit = user.falsettoHighest ?? user.chestHighest
    if (user.falsettoHighest === undefined) {
      assumptions.push('裏声の最高音が未測定のため、地声の最高音で判定しています。')
    }
    constraints.push({ kind: 'lower', song: song.lowest, limit: user.lowest })
    constraints.push({ kind: 'upper', song: peak, limit })
    return {
      constraints,
      songSpan: { low: song.lowest, high: peak },
      userSpan: { low: user.lowest, high: limit },
      assumptions,
    }
  }

  // comfortable
  const peak = songPeak(song)
  const lowLimit = user.comfortLow ?? user.lowest
  const highLimit = user.comfortHigh ?? user.chestHighest
  if (user.comfortLow === undefined || user.comfortHigh === undefined) {
    assumptions.push(
      '「無理なく歌える音域」が一部未測定のため、未測定の側は地声の最低音・最高音で判定しています。',
    )
  }
  constraints.push({ kind: 'lower', song: song.lowest, limit: lowLimit })
  constraints.push({ kind: 'upper', song: peak, limit: highLimit })
  return {
    constraints,
    songSpan: { low: song.lowest, high: peak },
    userSpan: { low: lowLimit, high: highLimit },
    assumptions,
  }
}

/**
 * 収まるキー変更(半音)のうち、原キーに最も近いものを選ぶ。
 * 区間に 0 が含まれれば 0(原キー)。
 */
export function pickClosestShift(min: number, max: number): number {
  if (min > max) throw new RangeError('空の区間です')
  if (min <= 0 && 0 <= max) return 0
  return min > 0 ? min : max
}

export function judgeKeyFit(song: SongRange, user: UserRange, basis: JudgeBasis): KeyFitResult {
  const { constraints, songSpan, userSpan, assumptions } = buildConstraints(song, user, basis)

  let kMin = Number.NEGATIVE_INFINITY
  let kMax = Number.POSITIVE_INFINITY
  let lowMargin = Number.POSITIVE_INFINITY
  let highMargin = Number.POSITIVE_INFINITY

  for (const constraint of constraints) {
    if (constraint.kind === 'lower') {
      kMin = Math.max(kMin, constraint.limit - constraint.song)
      lowMargin = Math.min(lowMargin, constraint.song - constraint.limit)
    } else {
      kMax = Math.min(kMax, constraint.limit - constraint.song)
      highMargin = Math.min(highMargin, constraint.limit - constraint.song)
    }
  }

  const lowOk = lowMargin >= 0
  const highOk = highMargin >= 0
  const common = { basis, lowOk, highOk, lowMargin, highMargin, songSpan, userSpan, assumptions }

  if (kMin > kMax) {
    return {
      ...common,
      status: 'impossible',
      bestShift: null,
      feasible: null,
      widthShortfall: kMin - kMax,
    }
  }

  const bestShift = pickClosestShift(kMin, kMax)
  return {
    ...common,
    status: bestShift === 0 ? 'original' : 'shift',
    bestShift,
    feasible: { min: kMin, max: kMax },
    widthShortfall: 0,
  }
}

/** キー変更の表示用ラベル。+は上げる、−は下げる。 */
export function formatKeyShift(shift: number): string {
  if (shift === 0) return '原キー'
  return shift > 0 ? `キー+${shift}` : `キー−${Math.abs(shift)}`
}
