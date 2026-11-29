import { median } from '../music/range'

export interface OutlierResult {
  /** 外れ値を除いた値 */
  inliers: number[]
  /** 除外した値 */
  outliers: number[]
  /** 外れ値を除いた後の中央値。値が無ければ NaN */
  median: number
}

/**
 * 中央値から許容幅(tolerance)を超えて離れた値を外れ値として除外する。
 * 外れ値が中央値を引っ張らないよう、1回除外した後の中央値で再判定する。
 * ピッチ(MIDIノート番号)に使う場合、tolerance は半音単位。
 */
export function rejectOutliers(values: readonly number[], tolerance: number): OutlierResult {
  if (values.length === 0) return { inliers: [], outliers: [], median: Number.NaN }

  let center = median(values)
  const firstPass = values.filter((value) => Math.abs(value - center) <= tolerance)
  if (firstPass.length > 0) center = median(firstPass)

  const inliers: number[] = []
  const outliers: number[] = []
  for (const value of values) {
    if (Math.abs(value - center) <= tolerance) inliers.push(value)
    else outliers.push(value)
  }
  return { inliers, outliers, median: inliers.length > 0 ? median(inliers) : Number.NaN }
}
