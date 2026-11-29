/**
 * 波形を表示用に points 個へ間引く。各区間の最大振幅(符号付き)を代表値にして、
 * 細かいピークが消えないようにする。
 */
export function downsampleWaveform(samples: ArrayLike<number>, points: number): Float32Array {
  const output = new Float32Array(points)
  const bucket = samples.length / points
  for (let i = 0; i < points; i++) {
    const start = Math.floor(i * bucket)
    const end = Math.max(start + 1, Math.floor((i + 1) * bucket))
    let peak = 0
    for (let j = start; j < end && j < samples.length; j++) {
      if (Math.abs(samples[j]) > Math.abs(peak)) peak = samples[j]
    }
    output[i] = peak
  }
  return output
}
