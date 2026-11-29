/** テスト用の人工波形を生成する。 */

export function sine(frequency: number, sampleRate: number, length: number, amplitude = 0.3, phase = 0): Float32Array {
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    out[i] = amplitude * Math.sin(2 * Math.PI * frequency * (i / sampleRate) + phase)
  }
  return out
}

/**
 * 倍音を含む声に近い波形。harmonics[0] が基本波、harmonics[1] が第2倍音…の相対振幅。
 * 基本波より第2倍音が強い波形は、オクターブ誤検出が起きやすい。
 */
export function harmonicTone(
  frequency: number,
  sampleRate: number,
  length: number,
  harmonics: readonly number[],
  amplitude = 0.3,
  phase = 0,
): Float32Array {
  const out = new Float32Array(length)
  const norm = harmonics.reduce((sum, h) => sum + Math.abs(h), 0) || 1
  for (let i = 0; i < length; i++) {
    let value = 0
    harmonics.forEach((h, index) => {
      value += h * Math.sin(2 * Math.PI * frequency * (index + 1) * (i / sampleRate) + phase * (index + 1))
    })
    out[i] = (amplitude * value) / norm
  }
  return out
}

/** 再現性のある乱数(mulberry32)。 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function whiteNoise(length: number, amplitude: number, seed = 1): Float32Array {
  const random = seededRandom(seed)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) out[i] = amplitude * (random() * 2 - 1)
  return out
}

export function mix(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = a[i] + b[i]
  return out
}

/**
 * 連続する波形(長い1本の音)から、フレーム位置を進めながら窓を切り出す。
 * 実機の AnalyserNode と同様に、位相が連続した波形を渡せる。
 */
export function* frames(signal: Float32Array, frameSize: number, hop: number): Generator<Float32Array> {
  for (let start = 0; start + frameSize <= signal.length; start += hop) {
    yield signal.subarray(start, start + frameSize)
  }
}
