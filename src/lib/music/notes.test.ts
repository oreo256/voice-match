import { describe, expect, it } from 'vitest'
import { karaokeLabelToMidi, midiToKaraokeLabel } from './karaoke'
import {
  centsBetween,
  describeDeviation,
  frequencyToMidi,
  frequencyToMidiFloat,
  isBlackKey,
  midiToFrequency,
  midiToNoteName,
  parseNoteName,
} from './notes'

describe('周波数 → MIDIノート番号', () => {
  it('A4 = 440Hz は 69', () => {
    expect(frequencyToMidi(440)).toBe(69)
    expect(frequencyToMidiFloat(440)).toBeCloseTo(69, 10)
  })

  it('中央ド(261.6256Hz)は 60', () => {
    expect(frequencyToMidi(261.6256)).toBe(60)
  })

  it('1オクターブ上は +12', () => {
    expect(frequencyToMidi(880)).toBe(81)
    expect(frequencyToMidi(220)).toBe(57)
    expect(frequencyToMidiFloat(880) - frequencyToMidiFloat(440)).toBeCloseTo(12, 10)
  })

  it('男声の低音域・高音域の代表値', () => {
    expect(frequencyToMidi(82.407)).toBe(40) // E2
    expect(frequencyToMidi(493.883)).toBe(71) // B4
  })

  it('基準ピッチ(A4)を変えられる', () => {
    expect(frequencyToMidi(442, 442)).toBe(69)
    expect(frequencyToMidiFloat(440, 442)).toBeLessThan(69)
  })

  it('不正な周波数は NaN', () => {
    expect(frequencyToMidiFloat(0)).toBeNaN()
    expect(frequencyToMidiFloat(-5)).toBeNaN()
    expect(frequencyToMidiFloat(Number.NaN)).toBeNaN()
  })

  it('MIDIノート番号 → 周波数 は逆変換になっている', () => {
    for (let midi = 24; midi <= 96; midi++) {
      expect(frequencyToMidi(midiToFrequency(midi))).toBe(midi)
    }
    expect(midiToFrequency(69)).toBeCloseTo(440, 10)
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3)
  })
})

describe('MIDIノート番号 → 音名', () => {
  it('代表的な音名', () => {
    expect(midiToNoteName(60)).toBe('C4')
    expect(midiToNoteName(69)).toBe('A4')
    expect(midiToNoteName(66)).toBe('F#4')
    expect(midiToNoteName(21)).toBe('A0')
    expect(midiToNoteName(108)).toBe('C8')
    expect(midiToNoteName(0)).toBe('C-1')
  })

  it('黒鍵は # 表記', () => {
    expect(midiToNoteName(61)).toBe('C#4')
    expect(midiToNoteName(70)).toBe('A#4')
  })

  it('小数は四捨五入して表示する', () => {
    expect(midiToNoteName(65.6)).toBe('F#4')
    expect(midiToNoteName(65.4)).toBe('F4')
  })

  it('黒鍵の判定', () => {
    expect(isBlackKey(61)).toBe(true)
    expect(isBlackKey(60)).toBe(false)
    expect(isBlackKey(70)).toBe(true)
    expect(isBlackKey(71)).toBe(false)
  })

  it('音名 → MIDIノート番号', () => {
    expect(parseNoteName('A4')).toBe(69)
    expect(parseNoteName('F#4')).toBe(66)
    expect(parseNoteName('Bb3')).toBe(58)
    expect(parseNoteName('c4')).toBe(60)
    expect(parseNoteName('C-1')).toBe(0)
    expect(parseNoteName('H4')).toBeNull()
    expect(parseNoteName('')).toBeNull()
    expect(parseNoteName('X')).toBeNull()
  })

  it('音名 ↔ MIDIノート番号 の往復', () => {
    for (let midi = 12; midi <= 108; midi++) {
      expect(parseNoteName(midiToNoteName(midi))).toBe(midi)
    }
  })
})

describe('日本式(カラオケ)音域表記', () => {
  it('依頼文の例: F#4 → mid2F#、A4 → hiA', () => {
    expect(midiToKaraokeLabel(parseNoteName('F#4')!)).toBe('mid2F#')
    expect(midiToKaraokeLabel(parseNoteName('A4')!)).toBe('hiA')
  })

  it('グループは A(ラ)で切り替わる', () => {
    expect(midiToKaraokeLabel(68)).toBe('mid2G#') // G#4
    expect(midiToKaraokeLabel(69)).toBe('hiA') // A4
    expect(midiToKaraokeLabel(56)).toBe('mid1G#') // G#3
    expect(midiToKaraokeLabel(57)).toBe('mid2A') // A3
    expect(midiToKaraokeLabel(44)).toBe('lowG#') // G#2
    expect(midiToKaraokeLabel(45)).toBe('mid1A') // A2
  })

  it('中央ドは mid2C、1オクターブ上は hiC', () => {
    expect(midiToKaraokeLabel(60)).toBe('mid2C')
    expect(midiToKaraokeLabel(72)).toBe('hiC')
    expect(midiToKaraokeLabel(48)).toBe('mid1C')
    expect(midiToKaraokeLabel(36)).toBe('lowC')
  })

  it('hihi は A5(81)以上', () => {
    expect(midiToKaraokeLabel(80)).toBe('hiG#')
    expect(midiToKaraokeLabel(81)).toBe('hihiA')
    expect(midiToKaraokeLabel(84)).toBe('hihiC')
  })

  it('表記できない範囲は null', () => {
    expect(midiToKaraokeLabel(20)).toBeNull()
    expect(midiToKaraokeLabel(120)).toBeNull()
  })

  it('出典サイト(KeyTune)の表記と音名の対応が一致する', () => {
    // 出典ページに「mid1F (F3)」のように併記されていた組み合わせ
    const pairs: Array<[string, string]> = [
      ['mid1C', 'C3'],
      ['mid1F#', 'F#3'],
      ['mid1A', 'A2'],
      ['mid1A#', 'A#2'],
      ['mid1B', 'B2'],
      ['mid2A#', 'A#3'],
      ['mid2B', 'B3'],
      ['mid2E', 'E4'],
      ['mid2G#', 'G#4'],
      ['hiA', 'A4'],
      ['hiA#', 'A#4'],
      ['hiB', 'B4'],
      ['hiC', 'C5'],
      ['hiC#', 'C#5'],
      ['hiD', 'D5'],
      ['lowG#', 'G#2'],
      ['lowF', 'F2'],
    ]
    for (const [karaoke, scientific] of pairs) {
      expect(karaokeLabelToMidi(karaoke), karaoke).toBe(parseNoteName(scientific))
      expect(parseNoteName(karaoke), karaoke).toBe(parseNoteName(scientific))
    }
  })

  it('MIDIノート番号 ↔ カラオケ表記 の往復(lowlowA〜hihihiG#)', () => {
    for (let midi = 21; midi <= 104; midi++) {
      const label = midiToKaraokeLabel(midi)
      expect(label, String(midi)).not.toBeNull()
      expect(karaokeLabelToMidi(label!), label!).toBe(midi)
    }
  })

  it('不正な表記は null', () => {
    expect(karaokeLabelToMidi('mid3C')).toBeNull()
    expect(karaokeLabelToMidi('hiH')).toBeNull()
    expect(karaokeLabelToMidi('C4')).toBeNull()
  })
})

describe('基準音程からのずれ(cent)', () => {
  it('ちょうどA4なら 0 cent', () => {
    const { midi, cents } = describeDeviation(frequencyToMidiFloat(440))
    expect(midi).toBe(69)
    expect(cents).toBeCloseTo(0, 6)
  })

  it('+25 cent 高い音', () => {
    const freq = 440 * Math.pow(2, 25 / 1200)
    const { midi, cents } = describeDeviation(frequencyToMidiFloat(freq))
    expect(midi).toBe(69)
    expect(cents).toBeCloseTo(25, 6)
  })

  it('-30 cent 低い音', () => {
    const freq = 440 * Math.pow(2, -30 / 1200)
    const { midi, cents } = describeDeviation(frequencyToMidiFloat(freq))
    expect(midi).toBe(69)
    expect(cents).toBeCloseTo(-30, 6)
  })

  it('半音の真ん中を超えたら隣の音からのずれになる', () => {
    const freq = 440 * Math.pow(2, 60 / 1200) // +60 cent は A#4 の -40 cent
    const { midi, cents } = describeDeviation(frequencyToMidiFloat(freq))
    expect(midi).toBe(70)
    expect(cents).toBeCloseTo(-40, 6)
  })

  it('1200 cent は 1オクターブ', () => {
    expect(centsBetween(880, 440)).toBeCloseTo(1200, 8)
    expect(centsBetween(440, 440)).toBe(0)
    expect(centsBetween(466.1638, 440)).toBeCloseTo(100, 3)
  })
})
