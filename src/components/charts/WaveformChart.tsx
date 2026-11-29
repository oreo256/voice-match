import { COLORS } from '../../lib/theme'

interface Props {
  samples: Float32Array | null
  height?: number
}

const WIDTH = 512

/** 入力波形。小さい声でも形が見えるよう、振幅に応じて拡大して描く(最大8倍)。 */
export function WaveformChart({ samples, height = 96 }: Props) {
  const mid = height / 2
  let path = ''
  if (samples && samples.length > 1) {
    let peak = 0
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]))
    const gain = peak > 0.005 ? Math.min(8, 0.9 / peak) : 1
    const stepX = WIDTH / (samples.length - 1)
    for (let i = 0; i < samples.length; i++) {
      const y = mid - Math.max(-1, Math.min(1, samples[i] * gain)) * (mid - 3)
      path += `${i === 0 ? 'M' : 'L'}${(i * stepX).toFixed(1)} ${y.toFixed(1)}`
    }
  }
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="入力音声の波形"
      className="block w-full rounded-lg bg-surface"
      style={{ height }}
    >
      <line x1={0} x2={WIDTH} y1={mid} y2={mid} stroke={COLORS.grid} strokeWidth={1} />
      {path ? (
        <path d={path} fill="none" stroke={COLORS.falsetto} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
      ) : (
        <line x1={0} x2={WIDTH} y1={mid} y2={mid} stroke={COLORS.gridStrong} strokeWidth={1.5} />
      )}
    </svg>
  )
}
