import { describe, expect, it } from 'vitest'
import { DEFAULT_MEASUREMENT_CONFIG, resolveMeasurementConfig } from '../../config/measurement'
import { frames, harmonicTone, mix, sine, whiteNoise } from '../../test/signals'
import { centsBetween, frequencyToMidiFloat, midiToFrequency } from '../music/notes'
import { PitchPipeline, type FrameResult } from './pitchPipeline'

const FFT = DEFAULT_MEASUREMENT_CONFIG.fftSize

/** 連続した信号を実機のようにフレーム分割してパイプラインへ通す。 */
function runSignal(
  pipeline: PitchPipeline,
  signal: Float32Array,
  sampleRate: number,
  startMs = 0,
  hopMs = 16,
): FrameResult[] {
  const hop = Math.round((sampleRate * hopMs) / 1000)
  const results: FrameResult[] = []
  let index = 0
  for (const frame of frames(signal, FFT, hop)) {
    const timeMs = startMs + index * hopMs
    results.push(pipeline.process(frame, sampleRate, timeMs))
    index++
  }
  return results
}

describe('サイン波によるピッチ検出精度', () => {
  // 男声の低音〜ファルセットの高音まで(C2〜C6)
  const notes = [
    ['C2', 65.406],
    ['E2', 82.407],
    ['A2', 110],
    ['C3', 130.813],
    ['G3', 196],
    ['A3', 220],
    ['C4', 261.626],
    ['F#4', 369.994],
    ['A4', 440],
    ['C5', 523.251],
    ['A5', 880],
    ['C6', 1046.502],
  ] as const

  for (const sampleRate of [44100, 48000]) {
    for (const [name, frequency] of notes) {
      it(`${name}(${frequency}Hz) @${sampleRate}Hz を ±5 cent 以内で検出する`, () => {
        const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
        const signal = sine(frequency, sampleRate, sampleRate) // 1秒
        const results = runSignal(pipeline, signal, sampleRate)
        const voiced = results.filter((r) => r.frequency !== null)
        // ほぼすべてのフレームで検出できている
        expect(voiced.length).toBeGreaterThan(results.length * 0.95)
        for (const r of voiced) {
          expect(Math.abs(centsBetween(r.frequency!, frequency))).toBeLessThan(5)
        }
        const last = results.at(-1)!
        expect(Math.abs(centsBetween(midiToFrequency(last.midiFloat!), frequency))).toBeLessThan(5)
      })
    }
  }

  it('位相がずれていても検出結果は変わらない', () => {
    for (const phase of [0, 1, 2, 3, 4, 5]) {
      const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
      const result = pipeline.process(sine(220, 48000, FFT, 0.3, phase), 48000, 0)
      expect(result.frequency, `phase=${phase}`).not.toBeNull()
      expect(Math.abs(centsBetween(result.frequency!, 220)), `phase=${phase}`).toBeLessThan(5)
    }
  })

  it('音量が違っても同じ音程を検出する', () => {
    for (const amplitude of [0.03, 0.1, 0.5, 0.9]) {
      const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
      const result = pipeline.process(sine(196, 48000, FFT, amplitude), 48000, 0)
      expect(result.reason, `amplitude=${amplitude}`).toBe('ok')
      expect(Math.abs(centsBetween(result.frequency!, 196))).toBeLessThan(5)
    }
  })

  it('音名とcentのずれを正しく返す(A4から+20cent)', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const frequency = 440 * Math.pow(2, 20 / 1200)
    const results = runSignal(pipeline, sine(frequency, 48000, 48000), 48000)
    const last = results.at(-1)!
    expect(last.note).toBe(69)
    expect(last.cents).toBeGreaterThan(15)
    expect(last.cents).toBeLessThan(25)
  })

  it('倍音を含む声に近い波形(基本波が弱い)でも、元のオクターブで検出する', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const signal = harmonicTone(180, 48000, 48000, [0.5, 1, 0.8, 0.5, 0.3, 0.2])
    const results = runSignal(pipeline, signal, 48000)
    const voiced = results.filter((r) => r.midiFloat !== null)
    expect(voiced.length).toBeGreaterThan(results.length * 0.9)
    const expected = frequencyToMidiFloat(180)
    for (const r of voiced.slice(5)) {
      expect(Math.abs(r.midiFloat! - expected)).toBeLessThan(0.5)
    }
  })
})

describe('実際の声に近い条件での精度', () => {
  it('弱い背景ノイズ(SNR約20dB)が乗っていても ±15 cent 以内で検出する', () => {
    for (const frequency of [110, 196, 261.626, 440, 698.456]) {
      const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
      const voice = harmonicTone(frequency, 48000, 48000, [1, 0.6, 0.4, 0.2], 0.3)
      const signal = mix(voice, whiteNoise(48000, 0.03, 5))
      const results = runSignal(pipeline, signal, 48000).filter((r) => r.midiFloat !== null)
      expect(results.length, `${frequency}Hz`).toBeGreaterThan(40)
      for (const r of results.slice(5)) {
        expect(Math.abs(centsBetween(midiToFrequency(r.midiFloat!), frequency)), `${frequency}Hz`).toBeLessThan(15)
      }
    }
  })

  it('ビブラート(±30 cent, 5.5Hz)がかかった声の中心音を、半音未満の誤差で捉える', () => {
    const sampleRate = 48000
    const center = 261.626 // C4
    const length = sampleRate * 2
    const signal = new Float32Array(length)
    let phase = 0
    for (let i = 0; i < length; i++) {
      const cents = 30 * Math.sin(2 * Math.PI * 5.5 * (i / sampleRate))
      phase += (2 * Math.PI * center * Math.pow(2, cents / 1200)) / sampleRate
      signal[i] = 0.3 * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase)) / 1.75
    }
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const results = runSignal(pipeline, signal, sampleRate)
    const stable = results.filter((r) => r.stable)
    expect(stable.length).toBeGreaterThan(20)
    for (const r of stable) {
      expect(r.stable!.midi).toBe(60)
      expect(Math.abs(r.stable!.exactMidi - 60)).toBeLessThan(0.25)
    }
  })
})

describe('フィルタリング', () => {
  it('無音ではピッチ検出を行わない', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const result = pipeline.process(new Float32Array(FFT), 48000, 0)
    expect(result.reason).toBe('silent')
    expect(result.frequency).toBeNull()
    expect(result.midiFloat).toBeNull()
    expect(result.note).toBeNull()
  })

  it('入力音量が閾値より小さい音は無視する(約 -60dBFS)', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const result = pipeline.process(sine(220, 48000, FFT, 0.0014), 48000, 0)
    expect(result.reason).toBe('silent')
    expect(result.frequency).toBeNull()
  })

  it('閾値は設定で変えられる(音量を上げると同じ音が無視される)', () => {
    const strict = new PitchPipeline(resolveMeasurementConfig({ minVolumeDb: -25 }))
    const loose = new PitchPipeline(resolveMeasurementConfig({ minVolumeDb: -60 }))
    const signal = sine(220, 48000, FFT, 0.05) // 約 -29dBFS RMS
    expect(strict.process(signal, 48000, 0).reason).toBe('silent')
    expect(loose.process(signal, 48000, 0).reason).toBe('ok')
  })

  it('ホワイトノイズはピッチとして採用しない(信頼度が低い)', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    let accepted = 0
    const total = 100
    for (let seed = 1; seed <= total; seed++) {
      const result = pipeline.process(whiteNoise(FFT, 0.3, seed), 48000, seed * 16)
      if (result.reason === 'ok') accepted++
    }
    expect(accepted).toBeLessThanOrEqual(total * 0.03)
  })

  it('強い雑音の中の弱い声は、信頼度が足りなければ採用しない', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    let accepted = 0
    for (let seed = 1; seed <= 50; seed++) {
      const signal = mix(sine(220, 48000, FFT, 0.03), whiteNoise(FFT, 0.4, seed))
      if (pipeline.process(signal, 48000, seed * 16).reason === 'ok') accepted++
    }
    expect(accepted).toBeLessThanOrEqual(5)
  })

  it('周波数の範囲外(上限超え)は採用しない', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const result = pipeline.process(sine(2500, 48000, FFT), 48000, 0)
    expect(result.reason).toBe('unclear')
    expect(result.midiFloat).toBeNull()
  })
})

describe('パイプライン全体(平滑化・安定判定)', () => {
  it('一定の音を歌い続けると、500ms程度で安定した音として採用される', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const results = runSignal(pipeline, sine(293.665, 48000, 48000 * 2), 48000) // D4
    const firstStable = results.find((r) => r.stable)
    expect(firstStable).toBeDefined()
    expect(firstStable!.stable!.midi).toBe(62)
    expect(firstStable!.timeMs).toBeGreaterThanOrEqual(500)
    expect(firstStable!.timeMs).toBeLessThan(700)
  })

  it('瞬間的な高音(150ms)は測定結果として採用されない', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const silence = new Float32Array(48000)
    const blip = sine(880, 48000, Math.round(48000 * 0.15))
    const signal = new Float32Array(silence.length + blip.length + silence.length)
    signal.set(blip, silence.length)
    const results = runSignal(pipeline, signal, 48000)
    expect(results.some((r) => r.frequency !== null)).toBe(true) // 検出はされる
    expect(results.every((r) => r.stable === null)).toBe(true) // が、採用はされない
  })

  it('途中に1フレームだけオクターブ誤検出が混ざっても、表示ピッチが跳ねない', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const hop = Math.round(48000 * 0.016)
    const steady = sine(220, 48000, 48000)
    const results: FrameResult[] = []
    let index = 0
    for (const frame of frames(steady, FFT, hop)) {
      // 30フレーム目だけ 1オクターブ上(440Hz)の波形に差し替える
      const input = index === 30 ? sine(440, 48000, FFT) : frame
      results.push(pipeline.process(input, 48000, index * 16))
      index++
    }
    const around = results.slice(25, 36).filter((r) => r.midiFloat !== null)
    expect(around.length).toBeGreaterThan(8)
    for (const r of around) expect(Math.abs(r.midiFloat! - 57)).toBeLessThan(0.5)
  })

  it('無音を挟むと安定判定がやり直しになる', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const tone = sine(220, 48000, Math.round(48000 * 0.3))
    const gap = new Float32Array(Math.round(48000 * 0.3))
    const signal = new Float32Array(tone.length * 2 + gap.length)
    signal.set(tone, 0)
    signal.set(tone, tone.length + gap.length)
    const results = runSignal(pipeline, signal, 48000)
    expect(results.every((r) => r.stable === null)).toBe(true)
  })

  it('マイクが小さすぎる(ほぼ無音)状態が続くと quiet と診断する', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const results = runSignal(pipeline, new Float32Array(48000 * 4), 48000)
    expect(results.at(-1)!.signal).toBe('quiet')
    expect(results[5].signal).toBe('listening')
  })

  it('騒音(音量はあるがピッチが取れない)状態が続くと noisy と診断する', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const results = runSignal(pipeline, whiteNoise(48000 * 4, 0.3, 3), 48000)
    expect(results.at(-1)!.signal).toBe('noisy')
  })

  it('普通に歌えているときは ok', () => {
    const pipeline = new PitchPipeline(DEFAULT_MEASUREMENT_CONFIG)
    const results = runSignal(pipeline, sine(220, 48000, 48000 * 4), 48000)
    expect(results.at(-1)!.signal).toBe('ok')
  })
})
