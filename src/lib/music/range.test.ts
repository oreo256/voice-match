import { describe, expect, it } from 'vitest'
import { parseNoteName } from './notes'
import {
  formatSigned,
  formatSpan,
  formatWidth,
  isWithin,
  median,
  rangeOverlap,
  rangeWidthSemitones,
  semitoneDistance,
  semitonesToOctaves,
  transposeRange,
} from './range'

const n = (name: string): number => parseNoteName(name)!

describe('半音数・オクターブ数', () => {
  it('2音の距離は半音数', () => {
    expect(semitoneDistance(n('C4'), n('E4'))).toBe(4)
    expect(semitoneDistance(n('A4'), n('A3'))).toBe(-12)
    expect(semitoneDistance(n('F#3'), n('F#3'))).toBe(0)
  })

  it('音域幅 E2〜A4 は 29半音', () => {
    expect(rangeWidthSemitones({ low: n('E2'), high: n('A4') })).toBe(29)
  })

  it('12半音 = 1オクターブ', () => {
    expect(semitonesToOctaves(12)).toBe(1)
    expect(semitonesToOctaves(24)).toBe(2)
    expect(semitonesToOctaves(18)).toBeCloseTo(1.5, 10)
    expect(semitonesToOctaves(0)).toBe(0)
  })

  it('読みやすい表記', () => {
    expect(formatSpan(5)).toBe('5半音')
    expect(formatSpan(12)).toBe('1オクターブ')
    expect(formatSpan(29)).toBe('2オクターブと5半音')
    expect(formatSpan(-7)).toBe('7半音')
    expect(formatWidth({ low: n('C3'), high: n('C5') })).toBe('24半音(2.00オクターブ)')
  })

  it('符号付き表記', () => {
    expect(formatSigned(3)).toBe('+3')
    expect(formatSigned(-2, '半音')).toBe('−2半音')
    expect(formatSigned(0)).toBe('±0')
  })

  it('中央値', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNaN()
  })
})

describe('音域の重複範囲', () => {
  it('部分的に重なる', () => {
    const user = { low: n('E2'), high: n('A4') }
    const artist = { low: n('C3'), high: n('C5') }
    expect(rangeOverlap(user, artist)).toEqual({ low: n('C3'), high: n('A4') })
  })

  it('一方が他方を完全に含む', () => {
    const outer = { low: n('C2'), high: n('C6') }
    const inner = { low: n('G3'), high: n('G4') }
    expect(rangeOverlap(outer, inner)).toEqual(inner)
    expect(rangeOverlap(inner, outer)).toEqual(inner)
  })

  it('重ならない場合は null', () => {
    expect(rangeOverlap({ low: n('C2'), high: n('C3') }, { low: n('D3'), high: n('C4') })).toBeNull()
  })

  it('1音だけ接する場合は幅0の重なり', () => {
    expect(rangeOverlap({ low: n('C2'), high: n('C3') }, { low: n('C3'), high: n('C4') })).toEqual({
      low: n('C3'),
      high: n('C3'),
    })
  })

  it('包含判定と移調', () => {
    expect(isWithin({ low: 50, high: 60 }, { low: 48, high: 62 })).toBe(true)
    expect(isWithin({ low: 47, high: 60 }, { low: 48, high: 62 })).toBe(false)
    expect(transposeRange({ low: 50, high: 60 }, -3)).toEqual({ low: 47, high: 57 })
  })
})
