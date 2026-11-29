import { median } from '../music/range'

/** 直近 N 個の値の中央値を返すフィルタ。単発のスパイク(誤検出)を除去する。 */
export class MedianFilter {
  private readonly values: number[] = []
  private readonly size: number

  constructor(size: number) {
    if (size < 1) throw new RangeError('size は 1 以上が必要です')
    this.size = size
  }

  push(value: number): number {
    this.values.push(value)
    if (this.values.length > this.size) this.values.shift()
    return median(this.values)
  }

  reset(): void {
    this.values.length = 0
  }
}

/** 指数移動平均。alpha が大きいほど新しい値に素早く追従する。 */
export class ExponentialSmoother {
  private current: number | null = null
  private readonly alpha: number

  constructor(alpha: number) {
    if (!(alpha > 0 && alpha <= 1)) throw new RangeError('alpha は 0 より大きく 1 以下が必要です')
    this.alpha = alpha
  }

  push(value: number): number {
    this.current = this.current === null ? value : this.current + this.alpha * (value - this.current)
    return this.current
  }

  reset(): void {
    this.current = null
  }
}
