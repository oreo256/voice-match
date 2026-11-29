import type { MeasurementConfig } from '../../config/measurement'
import { rejectOutliers } from './outliers'

/** 一定時間安定して歌われたと判定された音。 */
export interface StableNote {
  /** 最も近い音のMIDIノート番号(整数) */
  midi: number
  /** 外れ値を除いた中央値(小数のMIDIノート番号) */
  exactMidi: number
  /** 安定して歌われていた時間(ms)。判定窓の長さ。 */
  durationMs: number
  /** 判定窓の中で、許容幅に収まっていたフレームの割合(0〜1) */
  inlierRatio: number
}

interface Sample {
  t: number
  midi: number
}

type StabilityConfig = Pick<
  MeasurementConfig,
  'stableDurationMs' | 'stableToleranceSemitones' | 'stableMinInlierRatio' | 'maxGapMs'
>

/**
 * 同じ音名付近で一定時間続いた音だけを「安定した音」として返す。
 *
 * - 無声フレーム(null)が maxGapMs を超えて続いたら、判定をやり直す。
 * - 判定窓(stableDurationMs)の中央値から許容幅を超えるフレームは外れ値として除外し、
 *   残りが一定割合以上なら安定とみなす。ビブラートや単発の誤検出に強い。
 */
export class StableNoteDetector {
  private samples: Sample[] = []
  private runStart: number | null = null
  private readonly config: StabilityConfig

  constructor(config: StabilityConfig) {
    this.config = config
  }

  /**
   * 1フレーム分の結果を入れる。
   * @param timeMs フレームの時刻(ms)
   * @param midi ピッチ(小数のMIDIノート番号)。ピッチが取れない/無音のときは null
   */
  push(timeMs: number, midi: number | null): StableNote | null {
    const last = this.samples.at(-1)
    if (last && timeMs - last.t > this.config.maxGapMs) this.reset()
    if (midi === null) return null

    if (this.runStart === null) this.runStart = timeMs
    this.samples.push({ t: timeMs, midi })

    const windowStart = timeMs - this.config.stableDurationMs
    while (this.samples.length > 0 && this.samples[0].t < windowStart) this.samples.shift()

    // 連続して鳴っていた時間が窓の長さに満たなければ、まだ判定しない
    if (timeMs - this.runStart < this.config.stableDurationMs) return null

    const minSamples = Math.max(6, Math.floor(this.config.stableDurationMs / 80))
    if (this.samples.length < minSamples) return null

    const values = this.samples.map((sample) => sample.midi)
    const { inliers, median: center } = rejectOutliers(values, this.config.stableToleranceSemitones)
    const ratio = inliers.length / values.length
    if (ratio < this.config.stableMinInlierRatio || Number.isNaN(center)) return null

    return {
      midi: Math.round(center),
      exactMidi: center,
      durationMs: this.config.stableDurationMs,
      inlierRatio: ratio,
    }
  }

  reset(): void {
    this.samples = []
    this.runStart = null
  }
}
