import { describe, expect, it } from 'vitest'
import { DEFAULT_MEASUREMENT_CONFIG } from '../../config/measurement'
import { seededRandom } from '../../test/signals'
import { rejectOutliers } from './outliers'
import { OctaveGuard } from './octaveGuard'
import { RangeTracker } from './rangeTracker'
import { StableNoteDetector, type StableNote } from './stability'

const FRAME_MS = 16

/** 時刻0から durationMs の間、frameごとに value(t) を入れて、安定判定の結果を集める。 */
function run(
  detector: StableNoteDetector,
  startMs: number,
  durationMs: number,
  value: (t: number) => number | null,
): Array<{ t: number; stable: StableNote | null }> {
  const results: Array<{ t: number; stable: StableNote | null }> = []
  for (let t = startMs; t < startMs + durationMs; t += FRAME_MS) {
    results.push({ t, stable: detector.push(t, value(t)) })
  }
  return results
}

describe('外れ値の除外', () => {
  it('中央値から離れた値だけを除外する', () => {
    const { inliers, outliers, median } = rejectOutliers([66, 66.1, 65.9, 66.2, 78, 54, 66], 0.8)
    expect(outliers.sort()).toEqual([54, 78])
    expect(inliers).toHaveLength(5)
    expect(median).toBeCloseTo(66, 1)
  })

  it('外れ値が多少混ざっても、中央値は外れ値に引っ張られない', () => {
    const values = [60, 60, 60, 60, 60, 60, 60, 72, 72]
    expect(rejectOutliers(values, 0.8).median).toBe(60)
  })

  it('許容幅に収まっていれば何も除外しない', () => {
    const result = rejectOutliers([66, 66.3, 65.8], 0.8)
    expect(result.outliers).toEqual([])
    expect(result.inliers).toHaveLength(3)
  })

  it('空配列', () => {
    const result = rejectOutliers([], 0.8)
    expect(result.inliers).toEqual([])
    expect(result.median).toBeNaN()
  })
})

describe('安定した音程の判定', () => {
  const config = DEFAULT_MEASUREMENT_CONFIG

  it('既定は同じ音名付近で500ms安定した音を採用する', () => {
    expect(config.stableDurationMs).toBe(500)
  })

  it('一定の音を出し続けると、500ms経過後に安定と判定される', () => {
    const detector = new StableNoteDetector(config)
    const results = run(detector, 0, 800, () => 66)
    const first = results.find((r) => r.stable)
    expect(first).toBeDefined()
    expect(first!.t).toBeGreaterThanOrEqual(500)
    expect(first!.t).toBeLessThan(560)
    expect(first!.stable!.midi).toBe(66)
  })

  it('500msに満たない音は採用しない', () => {
    const detector = new StableNoteDetector(config)
    const results = run(detector, 0, 450, () => 70)
    expect(results.every((r) => r.stable === null)).toBe(true)
  })

  it('ビブラート(±0.4半音)があっても安定と判定する', () => {
    const detector = new StableNoteDetector(config)
    const results = run(detector, 0, 1000, (t) => 66.2 + 0.4 * Math.sin(2 * Math.PI * 5.5 * (t / 1000)))
    const stable = results.filter((r) => r.stable)
    expect(stable.length).toBeGreaterThan(10)
    expect(stable.every((r) => r.stable!.midi === 66)).toBe(true)
  })

  it('単発のオクターブ誤検出などの外れ値(約8%)が混ざっても、元の音を安定と判定する', () => {
    const detector = new StableNoteDetector(config)
    const random = seededRandom(7)
    const results = run(detector, 0, 1200, () => (random() < 0.08 ? 66 + 12 : 66))
    const stable = results.filter((r) => r.stable)
    expect(stable.length).toBeGreaterThan(10)
    expect(stable.every((r) => r.stable!.midi === 66)).toBe(true)
  })

  it('外れ値が多すぎる(約30%)ときは安定と判定しない', () => {
    const detector = new StableNoteDetector(config)
    const random = seededRandom(11)
    const results = run(detector, 0, 1500, () => (random() < 0.3 ? 78 : 66))
    expect(results.every((r) => r.stable === null)).toBe(true)
  })

  it('音がふらつき続ける場合(グリッサンド)は安定と判定しない', () => {
    const detector = new StableNoteDetector(config)
    const results = run(detector, 0, 1500, (t) => 60 + t / 100) // 毎秒10半音で上昇
    expect(results.every((r) => r.stable === null)).toBe(true)
  })

  it('音が切り替わる途中で、前の音が誤って採用されたり、次の音が早すぎる段階で採用されたりしない', () => {
    const detector = new StableNoteDetector(config)
    const results = [
      ...run(detector, 0, 400, () => 66),
      ...run(detector, 400, 600, () => 71),
    ]
    // 66 は 400ms しか続いていないので採用されない
    expect(results.some((r) => r.stable?.midi === 66)).toBe(false)
    // 71 の滞在が窓の85%(約425ms)に達する前には採用されない
    const firstStable = results.find((r) => r.stable)
    expect(firstStable).toBeDefined()
    expect(firstStable!.stable!.midi).toBe(71)
    expect(firstStable!.t).toBeGreaterThanOrEqual(400 + 0.85 * 500 - FRAME_MS)
  })

  it('短い途切れ(80ms)は許容し、長い途切れ(200ms)は判定をやり直す', () => {
    const shortGap = new StableNoteDetector(config)
    const shortResults = [
      ...run(shortGap, 0, 300, () => 66),
      ...run(shortGap, 300, 80, () => null),
      ...run(shortGap, 380, 400, () => 66),
    ]
    expect(shortResults.some((r) => r.stable)).toBe(true)

    const longGap = new StableNoteDetector(config)
    const longResults = [
      ...run(longGap, 0, 300, () => 66),
      ...run(longGap, 300, 200, () => null),
      ...run(longGap, 500, 400, () => 66),
    ]
    // 途切れの後の 400ms では採用されない
    expect(longResults.filter((r) => r.t >= 500 && r.t < 900).every((r) => r.stable === null)).toBe(true)
  })

  it('安定時間は設定で変えられる', () => {
    const detector = new StableNoteDetector({ ...config, stableDurationMs: 300 })
    const results = run(detector, 0, 450, () => 66)
    const first = results.find((r) => r.stable)
    expect(first).toBeDefined()
    expect(first!.t).toBeLessThan(360)
  })
})

describe('オクターブ誤検出への対策', () => {
  const feed = (guard: OctaveGuard, midi: number, times: number): number[] =>
    Array.from({ length: times }, () => guard.process(midi))

  it('単発の1オクターブ上/下の誤検出は、元のオクターブに補正する', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    feed(guard, 57, 10)
    expect(guard.process(69)).toBeCloseTo(57, 6) // 1オクターブ上
    expect(guard.process(45)).toBeCloseTo(57, 6) // 1オクターブ下
    expect(guard.process(81)).toBeCloseTo(57, 6) // 2オクターブ上
    expect(guard.process(57.2)).toBeCloseTo(57.2, 6)
  })

  it('補正でも小数部(微妙なずれ)は保たれる', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    feed(guard, 57, 10)
    expect(guard.process(69.3)).toBeCloseTo(57.3, 6)
  })

  it('オクターブずれが続けば、実際の跳躍として受け入れる', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    feed(guard, 57, 10)
    const outputs = feed(guard, 69, DEFAULT_MEASUREMENT_CONFIG.octave.confirmFrames + 3)
    expect(outputs[0]).toBeCloseTo(57, 6)
    expect(outputs.at(-1)).toBeCloseTo(69, 6)
  })

  it('オクターブ以外の跳躍(5度上など)は補正しない', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    feed(guard, 57, 10)
    expect(guard.process(64)).toBe(64)
  })

  it('履歴が少ないうちは補正しない', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    expect(guard.process(57)).toBe(57)
    expect(guard.process(69)).toBe(69)
  })

  it('リセット後は新しい音から始められる', () => {
    const guard = new OctaveGuard(DEFAULT_MEASUREMENT_CONFIG.octave)
    feed(guard, 57, 10)
    guard.reset()
    expect(feed(guard, 69, 5)).toEqual([69, 69, 69, 69, 69])
  })
})

describe('最低音・最高音の記録', () => {
  const stable = (midi: number): StableNote => ({ midi, exactMidi: midi, durationMs: 500, inlierRatio: 1 })

  it('最高音は大きい方だけ更新される', () => {
    const tracker = new RangeTracker('highest')
    expect(tracker.update(stable(66))).toBe(true)
    expect(tracker.update(stable(64))).toBe(false)
    expect(tracker.update(stable(70))).toBe(true)
    expect(tracker.update(null)).toBe(false)
    expect(tracker.best).toBe(70)
  })

  it('最低音は小さい方だけ更新される', () => {
    const tracker = new RangeTracker('lowest')
    tracker.update(stable(50))
    tracker.update(stable(55))
    tracker.update(stable(47))
    expect(tracker.best).toBe(47)
  })

  it('リセットできる', () => {
    const tracker = new RangeTracker('highest')
    tracker.update(stable(70))
    tracker.reset()
    expect(tracker.best).toBeNull()
  })
})
