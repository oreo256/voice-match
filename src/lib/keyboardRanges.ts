import type { KeyboardMarker, KeyboardRanges } from '../components/charts/PianoKeyboard'
import type { MeasurementResult } from './storage/records'
import { COLORS } from './theme'

/** 測定結果から、鍵盤の色分け・目印・表示範囲を決める。 */
export function keyboardRangesFor(result: MeasurementResult): { ranges: KeyboardRanges; markers: KeyboardMarker[]; from: number; to: number } {
  const { lowest, chestHighest, falsettoHighest, comfortLow, comfortHigh } = result
  const ranges: KeyboardRanges = {
    chest: lowest !== undefined && chestHighest !== undefined && chestHighest >= lowest ? { low: lowest, high: chestHighest } : null,
    falsetto:
      chestHighest !== undefined && falsettoHighest !== undefined && falsettoHighest > chestHighest
        ? { low: chestHighest + 1, high: falsettoHighest }
        : null,
    comfort: comfortLow !== undefined && comfortHigh !== undefined && comfortHigh >= comfortLow ? { low: comfortLow, high: comfortHigh } : null,
  }
  const markers: KeyboardMarker[] = []
  if (lowest !== undefined) markers.push({ midi: lowest, label: '最低音', color: COLORS.chest })
  if (chestHighest !== undefined) markers.push({ midi: chestHighest, label: '地声最高', color: COLORS.chest })
  if (falsettoHighest !== undefined) markers.push({ midi: falsettoHighest, label: '裏声最高', color: COLORS.falsetto })

  const all = Object.values(result).filter((value): value is number => value !== undefined)
  const from = Math.min(36, (all.length > 0 ? Math.min(...all) : 36) - 3)
  const to = Math.max(84, (all.length > 0 ? Math.max(...all) : 84) + 3)
  return { ranges, markers, from, to }
}
