import type { StableNote } from './stability'

export type MeasureDirection = 'lowest' | 'highest'

/**
 * 測定中に出てきた「安定した音」の中から、最低音または最高音を記録する。
 * 安定判定を通った音だけを受け取るので、瞬間的なノイズでは更新されない。
 */
export class RangeTracker {
  private bestMidi: number | null = null
  readonly direction: MeasureDirection

  constructor(direction: MeasureDirection) {
    this.direction = direction
  }

  get best(): number | null {
    return this.bestMidi
  }

  /** 安定した音を受け取り、記録が更新されたら true を返す。 */
  update(stable: StableNote | null): boolean {
    if (!stable) return false
    const isBetter =
      this.bestMidi === null ||
      (this.direction === 'lowest' ? stable.midi < this.bestMidi : stable.midi > this.bestMidi)
    if (isBetter) this.bestMidi = stable.midi
    return isBetter
  }

  reset(): void {
    this.bestMidi = null
  }
}
