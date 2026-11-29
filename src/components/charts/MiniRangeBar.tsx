import { midiToNoteName } from '../../lib/music/notes'
import type { NoteRange } from '../../lib/music/range'
import { COLORS } from '../../lib/theme'

interface Props {
  /** あなたの音域(判定に使っている範囲) */
  user: NoteRange
  /** 曲の音域(キー変更前) */
  song: NoteRange
  /** キー変更後の曲の音域。変更が無ければ省略 */
  shifted?: NoteRange | null
}

const WIDTH = 320
/** 右側のラベル用の余白 */
const GUTTER = 44
const PLOT = WIDTH - GUTTER
const HEIGHT = 58
const PAD = 3

/** あなたの音域と曲の音域を、同じ音程軸で小さく並べて見せる。 */
export function MiniRangeBar({ user, song, shifted }: Props) {
  const all = [user, song, ...(shifted ? [shifted] : [])]
  const lo = Math.min(...all.map((range) => range.low)) - PAD
  const hi = Math.max(...all.map((range) => range.high)) + PAD
  const x = (midi: number) => ((midi - lo) / (hi - lo)) * PLOT
  const unit = PLOT / (hi - lo)
  const bar = (range: NoteRange, y: number, color: string, opacity = 1) => (
    <rect
      x={x(range.low) - unit / 2}
      y={y}
      width={Math.max(3, x(range.high) - x(range.low) + unit)}
      height={9}
      rx={3}
      fill={color}
      opacity={opacity}
    />
  )
  const label = `あなた ${midiToNoteName(user.low)}〜${midiToNoteName(user.high)}、曲 ${midiToNoteName(song.low)}〜${midiToNoteName(song.high)}${
    shifted ? `、キー変更後 ${midiToNoteName(shifted.low)}〜${midiToNoteName(shifted.high)}` : ''
  }`
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block w-full" role="img" aria-label={label}>
      {bar(user, 4, COLORS.chest)}
      {bar(song, 22, COLORS.artist, shifted ? 0.35 : 1)}
      {shifted && bar(shifted, 40, COLORS.comfort)}
      <text x={WIDTH} y={12} fontSize={9} fill={COLORS.muted} textAnchor="end">
        あなた
      </text>
      <text x={WIDTH} y={30} fontSize={9} fill={COLORS.muted} textAnchor="end">
        原曲
      </text>
      {shifted && (
        <text x={WIDTH} y={48} fontSize={9} fill={COLORS.muted} textAnchor="end">
          変更後
        </text>
      )}
    </svg>
  )
}
