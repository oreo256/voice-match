import { PitchDetector } from 'pitchy'
import type { MeasurementConfig } from '../../config/measurement'
import { describeDeviation, frequencyToMidiFloat } from '../music/notes'
import { SignalDiagnostics, type FrameReason, type SignalStatus } from './diagnostics'
import { OctaveGuard } from './octaveGuard'
import { ExponentialSmoother, MedianFilter } from './smoothing'
import { StableNoteDetector, type StableNote } from './stability'

/** 1フレーム(波形1回分)の解析結果。 */
export interface FrameResult {
  timeMs: number
  /** 入力音量(RMS, 0〜1) */
  rms: number
  /** 入力音量(dBFS)。無音は -Infinity ではなく -100 に丸める */
  volumeDb: number
  reason: FrameReason
  /** 検出した生の基本周波数(Hz)。ピッチが取れなければ null */
  frequency: number | null
  /** ピッチ検出の信頼度(0〜1) */
  clarity: number
  /** オクターブ補正・メディアンフィルタ後のピッチ(小数のMIDIノート番号)。安定判定などに使う */
  midiFloat: number | null
  /** 表示用に指数移動平均でさらに平滑化したピッチ(小数のMIDIノート番号) */
  displayMidi: number | null
  /** 最も近い音のMIDIノート番号(表示用ピッチから算出) */
  note: number | null
  /** 最も近い音からのずれ(cent, -50〜+50) */
  cents: number | null
  /** 安定した音と判定されたとき(それ以外は null) */
  stable: StableNote | null
  /** 環境診断 */
  signal: SignalStatus
}

export function computeRms(samples: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

export function rmsToDb(rms: number): number {
  return rms > 1e-5 ? 20 * Math.log10(rms) : -100
}

/**
 * 波形1フレームから、音量判定 → ピッチ検出 → 信頼度フィルタ → オクターブ補正 →
 * 平滑化 → 安定判定 までを行う。Web Audio には依存しないので、人工波形でテストできる。
 */
export class PitchPipeline {
  private detector: PitchDetector<Float32Array> | null = null
  private readonly octaveGuard: OctaveGuard
  private readonly median: MedianFilter
  private readonly display: ExponentialSmoother
  private readonly stability: StableNoteDetector
  private readonly diagnostics: SignalDiagnostics
  private lastVoicedAt: number | null = null
  private readonly config: MeasurementConfig

  constructor(config: MeasurementConfig) {
    this.config = config
    this.octaveGuard = new OctaveGuard(config.octave)
    this.median = new MedianFilter(config.medianFilterSize)
    this.display = new ExponentialSmoother(config.displaySmoothing)
    this.stability = new StableNoteDetector(config)
    this.diagnostics = new SignalDiagnostics(config.diagnostics)
  }

  process(samples: Float32Array, sampleRate: number, timeMs: number): FrameResult {
    const rms = computeRms(samples)
    const volumeDb = rmsToDb(rms)

    // 長く声が途切れたら、平滑化や基準音の状態を捨てる(次の音は別のオクターブかもしれない)
    if (this.lastVoicedAt !== null && timeMs - this.lastVoicedAt > this.config.maxGapMs) {
      this.octaveGuard.reset()
      this.median.reset()
      this.display.reset()
      this.lastVoicedAt = null
    }

    // 1. 入力音量によるフィルタ: 無音ならピッチ検出自体を行わない
    if (volumeDb < this.config.minVolumeDb) {
      return this.finish(timeMs, rms, volumeDb, 'silent', null, 0, null)
    }

    // 2. ピッチ検出
    const detector = this.getDetector(samples.length)
    const [frequency, clarity] = detector.findPitch(samples, sampleRate)

    // 3. 信頼度・周波数帯域によるフィルタ
    const inBand = frequency >= this.config.minFrequency && frequency <= this.config.maxFrequency
    if (!inBand || clarity < this.config.minClarity) {
      return this.finish(timeMs, rms, volumeDb, 'unclear', null, clarity, null)
    }

    // 4. オクターブ誤検出の補正 → 5. メディアンフィルタ
    const rawMidi = frequencyToMidiFloat(frequency)
    const corrected = this.octaveGuard.process(rawMidi)
    const smoothed = this.median.push(corrected)
    this.lastVoicedAt = timeMs

    return this.finish(timeMs, rms, volumeDb, 'ok', frequency, clarity, smoothed)
  }

  reset(): void {
    this.octaveGuard.reset()
    this.median.reset()
    this.display.reset()
    this.stability.reset()
    this.diagnostics.reset()
    this.lastVoicedAt = null
  }

  private finish(
    timeMs: number,
    rms: number,
    volumeDb: number,
    reason: FrameReason,
    frequency: number | null,
    clarity: number,
    midiFloat: number | null,
  ): FrameResult {
    const stable = this.stability.push(timeMs, midiFloat)
    this.diagnostics.push(timeMs, reason)

    let displayMidi: number | null = null
    let note: number | null = null
    let cents: number | null = null
    if (midiFloat !== null) {
      displayMidi = this.display.push(midiFloat)
      const deviation = describeDeviation(displayMidi)
      note = deviation.midi
      cents = deviation.cents
    }

    return {
      timeMs,
      rms,
      volumeDb,
      reason,
      frequency,
      clarity,
      midiFloat,
      displayMidi,
      note,
      cents,
      stable,
      signal: this.diagnostics.status(),
    }
  }

  private getDetector(length: number): PitchDetector<Float32Array> {
    if (!this.detector || this.detector.inputLength !== length) {
      this.detector = PitchDetector.forFloat32Array(length)
    }
    return this.detector
  }
}
