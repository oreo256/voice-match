import { midiToKaraokeLabel } from './music/karaoke'
import { midiToFrequency, midiToNoteName } from './music/notes'

/** 「F#4(mid2F#)」のように、音名とカラオケ表記を併記する。 */
export function formatNote(midi: number): string {
  const karaoke = midiToKaraokeLabel(midi)
  return karaoke ? `${midiToNoteName(midi)}(${karaoke})` : midiToNoteName(midi)
}

export function formatFrequency(midi: number): string {
  return `${midiToFrequency(midi).toFixed(1)}Hz`
}

const dateTimeFormat = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormat.format(date)
}

const shortDateFormat = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric' })

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : shortDateFormat.format(date)
}

/** 半音の差を「2半音高い」のように言葉にする。 */
export function describeDiff(semitones: number, higher: string, lower: string): string {
  const rounded = Math.round(semitones * 10) / 10
  if (rounded === 0) return '同じ高さ'
  return `${Math.abs(rounded)}半音${rounded > 0 ? higher : lower}`
}
