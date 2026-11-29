import type { MeasurementConfig } from '../../config/measurement'
import { median } from '../music/range'

/**
 * オクターブ誤検出への対策。
 *
 * 自己相関系のピッチ検出は、倍音の影響で1オクターブ上下の音を返すことがある。
 * 直近の基準音から「ちょうど12の倍数だけずれた値」が一時的に現れた場合は誤検出とみなして
 * 元のオクターブに補正する。ずれた値が confirmFrames 回続けば、実際に歌が跳躍したと判断して受け入れる。
 */
export class OctaveGuard {
  private readonly history: number[] = []
  private pending = 0
  private readonly config: MeasurementConfig['octave']

  constructor(config: MeasurementConfig['octave']) {
    this.config = config
  }

  /** MIDIノート番号(小数)を受け取り、必要ならオクターブ補正した値を返す。 */
  process(midi: number): number {
    if (this.history.length < 3) {
      this.remember(midi)
      return midi
    }

    const reference = median(this.history)
    const diff = midi - reference
    const octaves = Math.round(diff / 12)
    const isOctaveOff = octaves !== 0 && Math.abs(diff - 12 * octaves) <= this.config.toleranceSemitones

    if (!isOctaveOff) {
      this.pending = 0
      this.remember(midi)
      return midi
    }

    this.pending += 1
    if (this.pending >= this.config.confirmFrames) {
      // 実際にオクターブ跳躍したとみなし、基準を作り直す
      this.history.length = 0
      this.pending = 0
      this.remember(midi)
      return midi
    }

    const corrected = midi - 12 * octaves
    this.remember(corrected)
    return corrected
  }

  reset(): void {
    this.history.length = 0
    this.pending = 0
  }

  private remember(midi: number): void {
    this.history.push(midi)
    if (this.history.length > this.config.historySize) this.history.shift()
  }
}
