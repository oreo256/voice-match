import { useElementWidth } from '../../lib/hooks/useElementWidth'
import { COLORS } from '../../lib/theme'

export interface TrendSeries {
  key: string
  label: string
  color: string
  /** 時系列順の値。測定していない回は null */
  values: Array<number | null>
  marker: 'circle' | 'square' | 'diamond'
}

interface Props {
  /** X軸のラベル(時系列順) */
  labels: string[]
  series: TrendSeries[]
  formatY: (value: number) => string
  /** Y軸の目盛りの間隔の候補(値の単位)。高さに収まる最も細かい間隔を自動で選ぶ。 */
  yStepOptions?: readonly number[]
  height?: number
  ariaLabel: string
}

const MARGIN = { top: 12, right: 26, bottom: 26, left: 42 }
/** 縦軸のラベル同士に最低限あけたい間隔(px) */
const MIN_LABEL_GAP = 26

function Marker({ kind, x, y, color }: { kind: TrendSeries['marker']; x: number; y: number; color: string }) {
  if (kind === 'square') return <rect x={x - 4} y={y - 4} width={8} height={8} fill={color} stroke={COLORS.surface} strokeWidth={1.5} />
  if (kind === 'diamond') {
    return <path d={`M${x} ${y - 5.5} l5.5 5.5 l-5.5 5.5 l-5.5 -5.5 z`} fill={color} stroke={COLORS.surface} strokeWidth={1.5} />
  }
  return <circle cx={x} cy={y} r={4.5} fill={color} stroke={COLORS.surface} strokeWidth={1.5} />
}

/** 測定履歴の推移を折れ線で表示する(色に加えて、マーカーの形でも系列を区別できる)。 */
export function TrendChart({ labels, series, formatY, yStepOptions = [1, 2, 3, 4, 6, 12], height = 220, ariaLabel }: Props) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>()
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  if (all.length === 0) return null

  const plotW = width - MARGIN.left - MARGIN.right
  const plotH = height - MARGIN.top - MARGIN.bottom
  const dataLo = Math.min(...all) - 1
  const dataHi = Math.max(...all) + 1
  // ラベルが重ならない範囲で、最も細かい目盛り間隔を選ぶ(最後の候補は最も粗い)
  const yStep =
    yStepOptions.find((step) => Math.ceil((dataHi - dataLo) / step) * MIN_LABEL_GAP <= plotH) ??
    yStepOptions[yStepOptions.length - 1]
  const lo = Math.floor(dataLo / yStep) * yStep
  const hi = Math.max(lo + yStep * 3, Math.ceil(dataHi / yStep) * yStep)
  const count = labels.length
  const x = (index: number) => MARGIN.left + (count <= 1 ? plotW / 2 : (index / (count - 1)) * plotW)
  const y = (value: number) => MARGIN.top + plotH - ((value - lo) / (hi - lo)) * plotH

  const gridValues: number[] = []
  for (let value = lo; value <= hi; value += yStep) gridValues.push(value)

  // ラベルが重ならないよう、表示する間隔を間引く
  const labelEvery = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(plotW / 56))))

  return (
    <div ref={containerRef} className="w-full">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
        {gridValues.map((value) => (
          <g key={value}>
            <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={y(value)} y2={y(value)} stroke={COLORS.grid} strokeWidth={1} />
            <text x={MARGIN.left - 6} y={y(value) + 4} fontSize={11} fill={COLORS.muted} textAnchor="end">
              {formatY(value)}
            </text>
          </g>
        ))}
        {labels.map((label, index) =>
          index % labelEvery === 0 || index === count - 1 ? (
            <text
              key={`${label}-${index}`}
              x={x(index)}
              y={height - 8}
              fontSize={11}
              fill={COLORS.muted}
              textAnchor={index === count - 1 && count > 1 ? 'end' : index === 0 && count > 1 ? 'start' : 'middle'}
            >
              {label}
            </text>
          ) : null,
        )}
        {series.map((s) => {
          let path = ''
          let previous = false
          s.values.forEach((value, index) => {
            if (value === null) {
              previous = false
              return
            }
            path += `${previous ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`
            previous = true
          })
          return (
            <g key={s.key}>
              <path d={path} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />
              {s.values.map((value, index) =>
                value === null ? null : (
                  <g key={index}>
                    <Marker kind={s.marker} x={x(index)} y={y(value)} color={s.color} />
                    <title>{`${labels[index]} ${s.label}: ${formatY(value)}`}</title>
                  </g>
                ),
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
