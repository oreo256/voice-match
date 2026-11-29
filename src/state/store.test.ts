import { describe, expect, it } from 'vitest'
import { DEFAULT_TUNABLE, TUNABLE_LIMITS } from '../config/measurement'
import { createSafeStorage } from '../lib/storage/safeStorage'
import { EMPTY_DRAFT, type MeasurementRecord } from '../lib/storage/records'
import { DEFAULT_SETTINGS, STORAGE_KEYS, loadState, persistState, reducer, sanitizeSettings, type AppState } from './store'

const initial: AppState = { history: [], draft: EMPTY_DRAFT, settings: DEFAULT_SETTINGS }
const at = (day: number) => `2026-11-${String(day).padStart(2, '0')}T00:00:00.000Z`

describe('測定ドラフトの更新', () => {
  it('項目を個別に測定・再測定・削除できる', () => {
    let state = reducer(initial, { type: 'setStep', step: 'lowest', midi: 45, at: at(1) })
    state = reducer(state, { type: 'setStep', step: 'chestHighest', midi: 69, at: at(2) })
    expect(state.draft.result).toEqual({ lowest: 45, chestHighest: 69 })

    // 最低音だけを再測定しても、他の項目は変わらない
    state = reducer(state, { type: 'setStep', step: 'lowest', midi: 43, at: at(3) })
    expect(state.draft.result).toEqual({ lowest: 43, chestHighest: 69 })
    expect(state.draft.stepTimes.lowest).toBe(at(3))
    expect(state.draft.stepTimes.chestHighest).toBe(at(2))

    state = reducer(state, { type: 'clearStep', step: 'lowest' })
    expect(state.draft.result).toEqual({ chestHighest: 69 })
    expect(state.draft.stepTimes.lowest).toBeUndefined()
  })

  it('保存すると履歴に入り、内容を変えると未保存に戻る', () => {
    let state = reducer(initial, { type: 'setStep', step: 'lowest', midi: 45, at: at(1) })
    state = reducer(state, { type: 'setStep', step: 'chestHighest', midi: 69, at: at(2) })
    state = reducer(state, { type: 'saveDraft', id: 'r1', at: at(5) })
    expect(state.history).toHaveLength(1)
    expect(state.history[0]).toMatchObject({ id: 'r1', measuredAt: at(2), result: { lowest: 45, chestHighest: 69 } })
    expect(state.draft.savedId).toBe('r1')

    state = reducer(state, { type: 'setStep', step: 'falsettoHighest', midi: 76, at: at(6) })
    expect(state.draft.savedId).toBeUndefined()
    // 保存済みの履歴は、その後のドラフト変更の影響を受けない
    expect(state.history[0].result).toEqual({ lowest: 45, chestHighest: 69 })
  })

  it('何も測定していないときは保存しない', () => {
    expect(reducer(initial, { type: 'saveDraft', id: 'r', at: at(1) }).history).toEqual([])
  })

  it('履歴は新しい順。削除・全削除・インポートができる', () => {
    const make = (id: string, day: number): MeasurementRecord => ({ id, measuredAt: at(day), result: { lowest: 45 }, stepTimes: {} })
    let state = reducer(initial, { type: 'importRecords', records: [make('a', 1), make('c', 3), make('b', 2)] })
    expect(state.history.map((r) => r.id)).toEqual(['c', 'b', 'a'])
    state = reducer(state, { type: 'importRecords', records: [make('a', 1)] })
    expect(state.history).toHaveLength(3) // 重複は追加されない
    state = reducer(state, { type: 'deleteRecord', id: 'b' })
    expect(state.history.map((r) => r.id)).toEqual(['c', 'a'])
    state = reducer(state, { type: 'deleteAllRecords' })
    expect(state.history).toEqual([])
  })

  it('履歴を再測定用にドラフトへ読み込める', () => {
    const record: MeasurementRecord = { id: 'a', measuredAt: at(1), result: { lowest: 45 }, stepTimes: { lowest: at(1) } }
    const state = reducer(initial, { type: 'loadRecordToDraft', record })
    expect(state.draft.result).toEqual({ lowest: 45 })
    expect(state.draft.savedId).toBe('a')
  })
})

describe('設定', () => {
  it('範囲外の値は、許容範囲に丸める', () => {
    const settings = sanitizeSettings({ tunable: { minVolumeDb: -999, minClarity: 5, stableDurationMs: 0 }, toneVolume: 7 })
    expect(settings.tunable.minVolumeDb).toBe(TUNABLE_LIMITS.minVolumeDb.min)
    expect(settings.tunable.minClarity).toBe(TUNABLE_LIMITS.minClarity.max)
    expect(settings.tunable.stableDurationMs).toBe(TUNABLE_LIMITS.stableDurationMs.min)
    expect(settings.toneVolume).toBe(1)
  })

  it('壊れた設定は初期値に戻す', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitizeSettings({ tunable: { minVolumeDb: 'うるさい' } }).tunable.minVolumeDb).toBe(DEFAULT_TUNABLE.minVolumeDb)
  })

  it('一部だけ更新できる', () => {
    const state = reducer(initial, { type: 'updateSettings', settings: { tunable: { ...DEFAULT_TUNABLE, stableDurationMs: 700 } } })
    expect(state.settings.tunable.stableDurationMs).toBe(700)
    expect(state.settings.tunable.minClarity).toBe(DEFAULT_TUNABLE.minClarity)
    expect(reducer(state, { type: 'resetSettings' }).settings).toEqual(DEFAULT_SETTINGS)
  })
})

describe('保存と読み込み', () => {
  const memoryStorage = () => createSafeStorage(() => undefined)

  it('保存した内容を読み込める', () => {
    const storage = memoryStorage()
    let state = reducer(initial, { type: 'setStep', step: 'lowest', midi: 45, at: at(1) })
    state = reducer(state, { type: 'saveDraft', id: 'r1', at: at(2) })
    state = reducer(state, { type: 'updateSettings', settings: { toneVolume: 0.5 } })
    persistState(storage, state)
    const loaded = loadState(storage)
    expect(loaded.history).toEqual(state.history)
    expect(loaded.draft).toEqual(state.draft)
    expect(loaded.settings.toneVolume).toBe(0.5)
  })

  it('変更があったキーだけを書き込む', () => {
    const storage = memoryStorage()
    const written: string[] = []
    const spy = { ...storage, set: (key: string, value: string) => (written.push(key), storage.set(key, value)) }
    const next = reducer(initial, { type: 'updateSettings', settings: { toneVolume: 0.1 } })
    persistState(spy, next, initial)
    expect(written).toEqual([STORAGE_KEYS.settings])
  })

  it('壊れたJSONが入っていても、初期状態で起動できる', () => {
    const storage = memoryStorage()
    storage.set(STORAGE_KEYS.history, '{broken')
    storage.set(STORAGE_KEYS.draft, '"x"')
    storage.set(STORAGE_KEYS.settings, '[]')
    const loaded = loadState(storage)
    expect(loaded.history).toEqual([])
    expect(loaded.draft.result).toEqual({})
    expect(loaded.settings).toEqual(DEFAULT_SETTINGS)
  })
})
