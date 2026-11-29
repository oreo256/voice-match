import type { MeasurementConfig } from '../../config/measurement'

/** 1フレームの検出結果の分類。 */
export type FrameReason =
  /** 入力音量が閾値未満(無音) */
  | 'silent'
  /** 音量はあるが、ピッチが明確に取れない(信頼度が低い・帯域外) */
  | 'unclear'
  /** ピッチが取れた */
  | 'ok'

/**
 * マイク環境の診断。
 * - listening: 判定に十分なデータが無い
 * - ok: 問題なし
 * - quiet: ほとんどのフレームが無音(マイク音量が小さい、または歌っていない)
 * - noisy: 音量はあるのに、ほとんどピッチが取れない(周囲の騒音や息だけの声の可能性)
 */
export type SignalStatus = 'listening' | 'ok' | 'quiet' | 'noisy'

interface Entry {
  t: number
  reason: FrameReason
}

export class SignalDiagnostics {
  private entries: Entry[] = []
  private readonly config: MeasurementConfig['diagnostics']

  constructor(config: MeasurementConfig['diagnostics']) {
    this.config = config
  }

  push(timeMs: number, reason: FrameReason): void {
    this.entries.push({ t: timeMs, reason })
    const cutoff = timeMs - this.config.windowMs
    while (this.entries.length > 0 && this.entries[0].t < cutoff) this.entries.shift()
  }

  status(): SignalStatus {
    const first = this.entries[0]
    const last = this.entries.at(-1)
    // 観察時間が窓の8割に満たなければ判定しない
    if (!first || !last || last.t - first.t < this.config.windowMs * 0.8) return 'listening'

    const total = this.entries.length
    const silent = this.entries.filter((entry) => entry.reason === 'silent').length
    const unclear = this.entries.filter((entry) => entry.reason === 'unclear').length
    const audible = total - silent

    if (silent / total >= this.config.quietRatio) return 'quiet'
    if (audible >= 30 && unclear / audible >= this.config.noisyRatio) return 'noisy'
    return 'ok'
  }

  reset(): void {
    this.entries = []
  }
}
