import { useElementWidth } from '../../lib/hooks/useElementWidth'
import { midiToKaraokeLabel } from '../../lib/music/karaoke'
import { midiToNoteName } from '../../lib/music/notes'
import type { NoteRange } from '../../lib/music/range'
import { COLORS } from '../../lib/theme'

export interface BarSegment {
  from: number
  to: number
  color: string
  /** 区間の説明(スクリーンリーダー・ツールチップ用) */
  label: string
  /** 斜線で塗り、参考値や区別が無いデータであることを示す */
  hatched?: boolean
}

export interface BarRow {
  key: string
  label: string
  sublabel?: string
  segments: BarSegment[]
  /** バーの上に付ける目印(例: 平均最高音) */
  ticks?: Array<{ midi: number; label: string; color: string }>
  /** データが無い行に出す文言(バーの代わりに表示する) */
  placeholder?: string
  /** 左右の端の音名を表示するか */
  showEnds?: boolean
}

interface Props {
  rows: BarRow[]
  /** 全行で共通の縦の帯(例: 重複範囲) */
  highlight?: { range: NoteRange; label: string } | null
  ariaLabel: string
}

const MARGIN = { left: 10, right: 10 }
const ROW_HEIGHT = 56
const AXIS_HEIGHT = 40
const BAR_HEIGHT = 16
const PAD = 5

/** 全行の音域が収まる軸の範囲(両端に端の音名を書く余白つき)を求める。 */
function computeAxis(rows: BarRow[], highlight?: NoteRange | null): { lo: number; hi: number } {
  const values: number[] = []
  for (const row of rows) {
    for (const segment of row.segments) values.push(segment.from, segment.to)
    for (const tick of row.ticks ?? []) values.push(tick.midi)
  }
  if (highlight) values.push(highlight.low, highlight.high)
  if (values.length === 0) return { lo: 36, hi: 84 }
  const lo = Math.max(0, Math.min(...values) - PAD)
  const hi = Math.max(lo + 24, Math.max(...values) + PAD)
  return { lo, hi }
}

export function RangeComparisonChart({ rows, highlight, ariaLabel }: Props) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>()
  const axis = computeAxis(rows, highlight?.range)
  const plotW = width - MARGIN.left - MARGIN.right
  const x = (midi: number) => MARGIN.left + ((midi - axis.lo) / (axis.hi - axis.lo)) * plotW
  const perSemitone = plotW / (axis.hi - axis.lo)
  const height = AXIS_HEIGHT + rows.length * ROW_HEIGHT + 8

  // 目盛りは C(ド)の位置に、1オクターブごと
  const ticks: number[] = []
  for (let midi = Math.ceil(axis.lo / 12) * 12; midi <= axis.hi; midi += 12) ticks.push(midi)

  return (
    <div ref={containerRef} className="w-full">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
        {/* 縦の目盛り(Cの位置。1オクターブごと) */}
        {ticks.map((midi) => (
          <g key={midi}>
            <line x1={x(midi)} x2={x(midi)} y1={AXIS_HEIGHT - 6} y2={height - 6} stroke={COLORS.grid} strokeWidth={1} />
            <text x={x(midi)} y={13} fontSize={11} fill={COLORS.text} textAnchor="middle">
              {midiToNoteName(midi)}
            </text>
            <text x={x(midi)} y={27} fontSize={10} fill={COLORS.muted} textAnchor="middle">
              {midiToKaraokeLabel(midi) ?? ''}
            </text>
          </g>
        ))}

        {highlight && (
          <g>
            <rect
              x={x(highlight.range.low)}
              y={AXIS_HEIGHT - 6}
              width={Math.max(2, x(highlight.range.high) - x(highlight.range.low))}
              height={height - AXIS_HEIGHT - 2}
              fill={COLORS.comfort}
              opacity={0.1}
            />
            <title>{highlight.label}</title>
          </g>
        )}

        {rows.map((row, index) => {
          const top = AXIS_HEIGHT + index * ROW_HEIGHT
          const barY = top + 24
          const first = row.segments.length > 0 ? Math.min(...row.segments.map((s) => s.from)) : null
          const lastNote = row.segments.length > 0 ? Math.max(...row.segments.map((s) => s.to)) : null
          const hatchId = `hatch-${row.key}`
          return (
            <g key={row.key}>
              <text x={MARGIN.left} y={top + 14} fontSize={13} fontWeight={600} fill={COLORS.text}>
                {row.label}
                {row.sublabel && (
                  <tspan fill={COLORS.muted} fontWeight={400} fontSize={11}>
                    {'  '}
                    {row.sublabel}
                  </tspan>
                )}
              </text>

              {row.segments.length === 0 && row.placeholder && (
                <g>
                  <rect
                    x={MARGIN.left}
                    y={barY}
                    width={plotW}
                    height={BAR_HEIGHT}
                    rx={5}
                    fill="none"
                    stroke={COLORS.gridStrong}
                    strokeDasharray="4 4"
                  />
                  <text x={MARGIN.left + plotW / 2} y={barY + 12} fontSize={11} fill={COLORS.muted} textAnchor="middle">
                    {row.placeholder}
                  </text>
                </g>
              )}

              {row.segments.map((segment) => {
                const w = Math.max(3, x(segment.to) - x(segment.from) + (segment.to > segment.from ? perSemitone : 0))
                return (
                  <g key={`${segment.label}-${segment.from}`}>
                    {segment.hatched && (
                      <defs>
                        <pattern id={hatchId} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                          <rect width={6} height={6} fill={segment.color} opacity={0.35} />
                          <line x1={0} y1={0} x2={0} y2={6} stroke={segment.color} strokeWidth={3} />
                        </pattern>
                      </defs>
                    )}
                    <rect
                      x={x(segment.from) - perSemitone / 2}
                      y={barY}
                      width={w}
                      height={BAR_HEIGHT}
                      rx={4}
                      fill={segment.hatched ? `url(#${hatchId})` : segment.color}
                      stroke={segment.hatched ? segment.color : 'none'}
                      strokeWidth={1}
                    >
                      <title>{segment.label}</title>
                    </rect>
                  </g>
                )
              })}

              {row.showEnds !== false && first !== null && lastNote !== null && (
                <>
                  <text
                    x={x(first) - perSemitone / 2 - 4}
                    y={barY + 12}
                    fontSize={11}
                    fill={COLORS.text}
                    textAnchor="end"
                    className="tabular"
                  >
                    {midiToNoteName(first)}
                  </text>
                  <text
                    x={x(lastNote) + perSemitone / 2 + 4}
                    y={barY + 12}
                    fontSize={11}
                    fill={COLORS.text}
                    textAnchor="start"
                    className="tabular"
                  >
                    {midiToNoteName(lastNote)}
                  </text>
                </>
              )}

              {(row.ticks ?? []).map((tick) => (
                <g key={tick.label}>
                  <path
                    d={`M${x(tick.midi)} ${barY - 2} l4 -6 h-8 z`}
                    fill={tick.color}
                    stroke={COLORS.surface}
                    strokeWidth={0.8}
                  />
                  <title>{`${tick.label} ${midiToNoteName(tick.midi)}`}</title>
                </g>
              ))}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
