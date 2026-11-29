/**
 * 周波数・MIDIノート番号・音名の変換。
 * 基準は A4 = 440Hz(MIDIノート番号 69)。
 * 音名は国際式(C4 = 中央ド = MIDI 60)で、黒鍵は # 表記に統一する。
 */
import { karaokeLabelToMidi } from './karaoke'

export const A4_FREQUENCY = 440
export const A4_MIDI = 69

export const PITCH_CLASS_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10])

/** 周波数(Hz) → 小数を含むMIDIノート番号。 */
export function frequencyToMidiFloat(frequency: number, a4 = A4_FREQUENCY): number {
  if (!(frequency > 0) || !Number.isFinite(frequency)) return Number.NaN
  return A4_MIDI + 12 * Math.log2(frequency / a4)
}

/** 周波数(Hz) → 最も近いMIDIノート番号(整数)。 */
export function frequencyToMidi(frequency: number, a4 = A4_FREQUENCY): number {
  return Math.round(frequencyToMidiFloat(frequency, a4))
}

/** MIDIノート番号(小数可) → 周波数(Hz)。 */
export function midiToFrequency(midi: number, a4 = A4_FREQUENCY): number {
  return a4 * Math.pow(2, (midi - A4_MIDI) / 12)
}

/** 0〜11 の音階(C=0)を返す。負数にも対応。 */
export function pitchClassOf(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12
}

/** MIDIノート番号 → オクターブ番号(国際式。C4 の 4)。 */
export function octaveOf(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1
}

/** MIDIノート番号 → 音名(例: 66 → "F#4")。 */
export function midiToNoteName(midi: number): string {
  const rounded = Math.round(midi)
  return `${PITCH_CLASS_NAMES[pitchClassOf(rounded)]}${octaveOf(rounded)}`
}

/** MIDIノート番号 → オクターブなしの音名(例: 66 → "F#")。 */
export function midiToPitchClassName(midi: number): string {
  return PITCH_CLASS_NAMES[pitchClassOf(midi)]
}

export function isBlackKey(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(pitchClassOf(midi))
}

/** 基準音程(最も近い音)からのずれ。cent は -50〜+50 の範囲になる。 */
export interface NoteDeviation {
  /** 最も近い音のMIDIノート番号 */
  midi: number
  /** 最も近い音からのずれ(cent) */
  cents: number
}

export function describeDeviation(midiFloat: number): NoteDeviation {
  const midi = Math.round(midiFloat)
  return { midi, cents: (midiFloat - midi) * 100 }
}

/** 周波数 f が基準周波数 ref から何cent離れているか。 */
export function centsBetween(frequency: number, reference: number): number {
  return 1200 * Math.log2(frequency / reference)
}

const NOTE_PATTERN = /^([A-Ga-g])([#♯b♭]?)(-?\d{1,2})$/

/**
 * 音名文字列 → MIDIノート番号。
 * - 国際式: "F#4", "Bb3", "C-1"
 * - カラオケ式: "mid2F#", "hiA", "lowG#"
 * 解釈できない場合は null。
 */
export function parseNoteName(text: string): number | null {
  const trimmed = text.trim()
  const karaoke = karaokeLabelToMidi(trimmed)
  if (karaoke !== null) return karaoke

  const match = NOTE_PATTERN.exec(trimmed)
  if (!match) return null
  const letter = match[1].toUpperCase()
  const accidental = match[2]
  const octave = Number.parseInt(match[3], 10)
  const base = PITCH_CLASS_NAMES.indexOf(letter as (typeof PITCH_CLASS_NAMES)[number])
  if (base < 0) return null
  let pitchClass = base
  if (accidental === '#' || accidental === '♯') pitchClass += 1
  if (accidental === 'b' || accidental === '♭') pitchClass -= 1
  const midi = (octave + 1) * 12 + pitchClass
  return midi
}
