/**
 * 声域測定のパラメータ。
 *
 * 精度に関わる値はすべてここに集約している。マイクや環境に合わせて調整したい場合は、
 * この既定値を変えるか、設定画面から上書きできる項目(UserTunableConfig)を使う。
 */

export interface MeasurementConfig {
  /** AnalyserNode のFFTサイズ。ピッチ検出に使う波形のサンプル数(2の累乗)。 */
  fftSize: number
  /** 検出する基本周波数の下限(Hz)。約 B1。 */
  minFrequency: number
  /** 検出する基本周波数の上限(Hz)。約 F#6。 */
  maxFrequency: number
  /** この音量(dBFS, RMS)未満は無音とみなし、ピッチ検出を止める。 */
  minVolumeDb: number
  /** ピッチ検出の信頼度(0〜1)がこの値未満のフレームは採用しない。 */
  minClarity: number
  /** 同じ音名付近でこの時間(ms)以上安定した音だけを測定結果として採用する。 */
  stableDurationMs: number
  /** 安定判定: 中央値からの許容幅(半音)。ビブラートや揺れを許容する。 */
  stableToleranceSemitones: number
  /** 安定判定: 許容幅に収まっているフレームの最低割合(0〜1)。残りは外れ値として除外する。 */
  stableMinInlierRatio: number
  /** 安定判定: この時間(ms)以上ピッチが途切れたら、安定判定のやり直しにする。 */
  maxGapMs: number
  /** 平滑化: メディアンフィルタのフレーム数(奇数)。 */
  medianFilterSize: number
  /** 平滑化: 表示用の指数移動平均の係数(0〜1。大きいほど追従が速い)。 */
  displaySmoothing: number
  /** オクターブ誤検出対策 */
  octave: {
    /** 直近の基準音を決めるためのフレーム履歴数 */
    historySize: number
    /** 基準音から±1オクターブずれた値が、この回数連続したら本当の跳躍として受け入れる */
    confirmFrames: number
    /** オクターブずれと判定する許容誤差(半音) */
    toleranceSemitones: number
  }
  /** 環境診断(音が小さすぎる/騒音が多い)の判定 */
  diagnostics: {
    /** 診断のために観察する時間(ms) */
    windowMs: number
    /** この割合以上のフレームが無音なら「音が小さすぎる」 */
    quietRatio: number
    /** 音量はあるのにピッチが取れないフレームがこの割合以上なら「騒音の可能性」 */
    noisyRatio: number
  }
}

export const DEFAULT_MEASUREMENT_CONFIG: Readonly<MeasurementConfig> = {
  fftSize: 2048,
  minFrequency: 60,
  maxFrequency: 1500,
  minVolumeDb: -45,
  minClarity: 0.9,
  stableDurationMs: 500,
  stableToleranceSemitones: 0.8,
  stableMinInlierRatio: 0.85,
  maxGapMs: 120,
  medianFilterSize: 5,
  displaySmoothing: 0.35,
  octave: {
    historySize: 12,
    confirmFrames: 8,
    toleranceSemitones: 0.7,
  },
  diagnostics: {
    windowMs: 3000,
    quietRatio: 0.95,
    noisyRatio: 0.85,
  },
}

/** 設定画面から変更できる項目。 */
export interface UserTunableConfig {
  minVolumeDb: number
  minClarity: number
  stableDurationMs: number
}

export const TUNABLE_LIMITS = {
  minVolumeDb: { min: -60, max: -25, step: 1 },
  minClarity: { min: 0.8, max: 0.98, step: 0.01 },
  stableDurationMs: { min: 300, max: 1000, step: 50 },
} as const

export const DEFAULT_TUNABLE: Readonly<UserTunableConfig> = {
  minVolumeDb: DEFAULT_MEASUREMENT_CONFIG.minVolumeDb,
  minClarity: DEFAULT_MEASUREMENT_CONFIG.minClarity,
  stableDurationMs: DEFAULT_MEASUREMENT_CONFIG.stableDurationMs,
}

export function resolveMeasurementConfig(tunable: Partial<UserTunableConfig> = {}): MeasurementConfig {
  const base = DEFAULT_MEASUREMENT_CONFIG
  return {
    ...base,
    octave: { ...base.octave },
    diagnostics: { ...base.diagnostics },
    minVolumeDb: tunable.minVolumeDb ?? base.minVolumeDb,
    minClarity: tunable.minClarity ?? base.minClarity,
    stableDurationMs: tunable.stableDurationMs ?? base.stableDurationMs,
  }
}

/** 試聴音(ピアノ鍵盤のクリック)の設定。 */
export const TONE_CONFIG = {
  /** 音量の初期値(0〜1)。控えめに設定する。 */
  defaultVolume: 0.3,
  /** 最大ゲイン。音量スライダーが最大でも大きくなりすぎないようにする。 */
  maxGain: 0.25,
  durationMs: 900,
  attackMs: 15,
  releaseMs: 180,
} as const

/** カラオケのキー変更でよく使われる範囲(半音)。これを超える変更は注意を表示する。 */
export const COMMON_KEY_SHIFT_LIMIT = 6
