import { useState } from 'react'
import { useElementWidth } from '../../lib/hooks/useElementWidth'
import type { HistoryPoint } from '../../lib/hooks/useLiveAnalysis'
import { midiToKaraokeLabel } from '../../lib/music/karaoke'
import { isBlackKey, midiToNoteName } from '../../lib/music/notes'
import { COLORS } from '../../lib/theme'

interface Props {
  history: HistoryPoint[]
  windowMs?: number
  height?: number
  /** 測定中に記録されている最低音/最高音の位置に補助線を引く */
  markers?: ReadonlyArray<{ midi: number; label: string; color: string }>
}

const MARGIN = { top: 10, right: 54, bottom: 18, left: 38 }
const MIN_SPAN = 14
const DEFAULT_RANGE = { lo: 48, hi: 72 } // C3〜C5

/**
 * 縦軸の範囲は、広がるときは即座に、狭まるときは十分に余裕ができたときだけ更新する。
 * (毎フレーム軸が動くと、グラフが読みにくくなるため)
 */
function nextRange(
  previous: { lo: number; hi: number },
  history: HistoryPoint[],
  markers: ReadonlyArray<{ midi: number }>,
): { lo: number; hi: number } {
  const values = [...history.flatMap((p) => (p.midi === null ? [] : [p.midi])), ...markers.map((m) => m.midi)]
  if (values.length === 0) return previous
  let lo = Math.floor(Math.min(...values) - 2)
  let hi = Math.ceil(Math.max(...values) + 2)
  if (hi - lo < MIN_SPAN) {
    const extra = MIN_SPAN - (hi - lo)
    lo -= Math.floor(extra / 2)
    hi += Math.ceil(extra / 2)
  }
  // 必要な範囲が現在の軸からはみ出したら、はみ出した分だけ広げる
  if (lo < previous.lo || hi > previous.hi) {
    return { lo: Math.min(lo, previous.lo), hi: Math.max(hi, previous.hi) }
  }
  // 軸が必要以上に広がっていたら、必要な範囲まで狭める
  if (previous.hi - previous.lo > hi - lo + 12) return { lo, hi }
  return previous
}

export function PitchHistoryChart({ history, windowMs = 10000, height = 260, markers = [] }: Props) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>()
  const [range, setRange] = useState(DEFAULT_RANGE)
  const neededRange = nextRange(range, history, markers)
  // 軸を変える必要があるときだけ更新する(変えないときは同じオブジェクトが返るので再描画は起きない)
  if (neededRange !== range) setRange(neededRange)

  const plotW = Math.max(40, width - MARGIN.left - MARGIN.right)
  const plotH = height - MARGIN.top - MARGIN.bottom
  const span = range.hi - range.lo
  const y = (midi: number) => MARGIN.top + plotH - ((midi - range.lo) / span) * plotH

  const now = history.length > 0 ? history[history.length - 1].t : 0
  const start = now - windowMs
  const x = (t: number) => MARGIN.left + ((t - start) / windowMs) * plotW

  // ピッチが連続している区間ごとに線を引く(途切れたところでは線を切る)
  let path = ''
  let previous: HistoryPoint | null = null
  for (const point of history) {
    if (point.midi === null) {
      previous = null
      continue
    }
    const connected = previous !== null && point.t - previous.t < 120
    path += `${connected ? 'L' : 'M'}${x(point.t).toFixed(1)} ${y(point.midi).toFixed(1)}`
    previous = point
  }

  const last = history.length > 0 ? history[history.length - 1] : null
  const grid: number[] = []
  for (let midi = Math.ceil(range.lo); midi <= Math.floor(range.hi); midi++) {
    if (!isBlackKey(midi)) grid.push(midi)
  }
  const showAllKaraoke = span <= 22
  // 1半音あたりの高さが小さいと、E-F・B-C のラベルが重なるので、F と B のラベルを省く
  const thinLabels = plotH / span < 14

  return (
    <div ref={containerRef} className="w-full">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`直近${Math.round(windowMs / 1000)}秒の音程の推移グラフ`}
        className="block"
      >
        <rect x={MARGIN.left} y={MARGIN.top} width={plotW} height={plotH} fill={COLORS.surface} rx={6} />
        {grid.map((midi) => {
          const isC = midi % 12 === 0
          const karaoke = midiToKaraokeLabel(midi)
          const pitchClass = midi % 12
          const showLabel = !thinLabels || (pitchClass !== 5 && pitchClass !== 11)
          return (
            <g key={midi}>
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + plotW}
                y1={y(midi)}
                y2={y(midi)}
                stroke={isC ? COLORS.gridStrong : COLORS.grid}
                strokeWidth={1}
              />
              {showLabel && (
                <text x={MARGIN.left - 6} y={y(midi) + 4} textAnchor="end" fontSize={11} fill={isC ? COLORS.text : COLORS.muted}>
                  {midiToNoteName(midi)}
                </text>
              )}
              {karaoke && showLabel && (showAllKaraoke || isC) && (
                <text x={MARGIN.left + plotW + 6} y={y(midi) + 4} fontSize={10} fill={COLORS.muted}>
                  {karaoke}
                </text>
              )}
            </g>
          )
        })}

        {markers.map((marker) => (
          <g key={marker.label}>
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + plotW}
              y1={y(marker.midi)}
              y2={y(marker.midi)}
              stroke={marker.color}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <text x={MARGIN.left + 6} y={y(marker.midi) - 4} fontSize={11} fontWeight={600} fill={marker.color}>
              {marker.label} {midiToNoteName(marker.midi)}
            </text>
          </g>
        ))}

        {path && (
          <path d={path} fill="none" stroke={COLORS.chest} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {last && last.midi !== null && (
          <circle cx={x(last.t)} cy={y(last.midi)} r={5} fill={COLORS.falsetto} stroke={COLORS.surface} strokeWidth={2} />
        )}

        <text x={MARGIN.left} y={height - 4} fontSize={10} fill={COLORS.muted}>
          −{Math.round(windowMs / 1000)}秒
        </text>
        <text x={MARGIN.left + plotW} y={height - 4} fontSize={10} fill={COLORS.muted} textAnchor="end">
          現在
        </text>
      </svg>
    </div>
  )
}
