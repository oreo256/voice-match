/**
 * 日本のカラオケで一般的な音域表記(lowA〜hihiG# など)との相互変換。
 *
 * 表記は「A(ラ)から始まる12音」を1グループとして数える。
 *   lowA = A1, mid1A = A2, mid2A = A3, hiA = A4(440Hz), hihiA = A5 ...
 *   mid2C = C4(中央ド), hiC = C5, mid2F# = F#4
 * つまりオクターブ番号が切り替わる位置(C)と、表記のグループが切り替わる位置(A)が異なる。
 */

/** グループ番号(A基準のオクターブ)→ 表記プレフィックス。 */
const GROUP_PREFIXES: Readonly<Record<number, string>> = {
  1: 'lowlow',
  2: 'low',
  3: 'mid1',
  4: 'mid2',
  5: 'hi',
  6: 'hihi',
  7: 'hihihi',
}

const PITCH_CLASS_LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

/** MIDIノート番号 → A基準のグループ番号。A4(69) が 5。 */
function groupIndexOf(midi: number): number {
  return Math.floor((Math.round(midi) - 9) / 12)
}

/**
 * MIDIノート番号 → カラオケ式表記(例: 66 → "mid2F#", 69 → "hiA")。
 * 表記できる範囲(lowlowA〜hihihiG#)の外は null。
 */
export function midiToKaraokeLabel(midi: number): string | null {
  const rounded = Math.round(midi)
  const prefix = GROUP_PREFIXES[groupIndexOf(rounded)]
  if (!prefix) return null
  return `${prefix}${PITCH_CLASS_LETTERS[((rounded % 12) + 12) % 12]}`
}

const KARAOKE_PATTERN = /^(lowlow|low|mid1|mid2|hihihi|hihi|hi)([A-G]#?)$/i

/** カラオケ式表記 → MIDIノート番号。解釈できなければ null。 */
export function karaokeLabelToMidi(label: string): number | null {
  const match = KARAOKE_PATTERN.exec(label.trim())
  if (!match) return null
  const prefix = match[1].toLowerCase()
  // 音名は大文字の A〜G。大文字小文字を区別しない正規表現で受けたので正規化する。
  const letter = match[2].toUpperCase()
  const group = Number(Object.keys(GROUP_PREFIXES).find((key) => GROUP_PREFIXES[Number(key)] === prefix))
  const pitchClass = PITCH_CLASS_LETTERS.indexOf(letter as (typeof PITCH_CLASS_LETTERS)[number])
  if (!Number.isFinite(group) || pitchClass < 0) return null
  // A(=9) を 0 とした位置。A,A#,B,C,... の順に 0〜11。
  const offsetFromA = (pitchClass - 9 + 12) % 12
  return 12 * group + 9 + offsetFromA
}
