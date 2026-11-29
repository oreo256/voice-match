/** アプリ全体の状態(測定ドラフト・履歴・設定)と、その更新ロジック。React に依存しない。 */
import {
  DEFAULT_TUNABLE,
  TONE_CONFIG,
  TUNABLE_LIMITS,
  type UserTunableConfig,
} from '../config/measurement'
import {
  EMPTY_DRAFT,
  latestStepTime,
  mergeRecords,
  parseDraft,
  parseRecords,
  type Draft,
  type MeasurementRecord,
  type StepId,
} from '../lib/storage/records'
import type { SafeStorage } from '../lib/storage/safeStorage'

export interface Settings {
  tunable: UserTunableConfig
  /** 試聴音の音量(0〜1) */
  toneVolume: number
}

export const DEFAULT_SETTINGS: Settings = {
  tunable: { ...DEFAULT_TUNABLE },
  toneVolume: TONE_CONFIG.defaultVolume,
}

export interface AppState {
  history: MeasurementRecord[]
  draft: Draft
  settings: Settings
}

export type Action =
  | { type: 'setStep'; step: StepId; midi: number; at: string }
  | { type: 'clearStep'; step: StepId }
  | { type: 'resetDraft' }
  | { type: 'saveDraft'; id: string; at: string }
  | { type: 'loadRecordToDraft'; record: MeasurementRecord }
  | { type: 'deleteRecord'; id: string }
  | { type: 'deleteAllRecords' }
  | { type: 'importRecords'; records: MeasurementRecord[] }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'resetSettings' }

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function sanitizeSettings(raw: unknown): Settings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS
  const source = raw as { tunable?: Partial<UserTunableConfig>; toneVolume?: unknown }
  const tunable = source.tunable ?? {}
  const num = (value: unknown, fallback: number): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return {
    tunable: {
      minVolumeDb: clamp(
        num(tunable.minVolumeDb, DEFAULT_TUNABLE.minVolumeDb),
        TUNABLE_LIMITS.minVolumeDb.min,
        TUNABLE_LIMITS.minVolumeDb.max,
      ),
      minClarity: clamp(
        num(tunable.minClarity, DEFAULT_TUNABLE.minClarity),
        TUNABLE_LIMITS.minClarity.min,
        TUNABLE_LIMITS.minClarity.max,
      ),
      stableDurationMs: clamp(
        num(tunable.stableDurationMs, DEFAULT_TUNABLE.stableDurationMs),
        TUNABLE_LIMITS.stableDurationMs.min,
        TUNABLE_LIMITS.stableDurationMs.max,
      ),
    },
    toneVolume: clamp(num(source.toneVolume, TONE_CONFIG.defaultVolume), 0, 1),
  }
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setStep':
      return {
        ...state,
        draft: {
          result: { ...state.draft.result, [action.step]: action.midi },
          stepTimes: { ...state.draft.stepTimes, [action.step]: action.at },
          savedId: undefined, // 内容が変わったので、未保存に戻す
        },
      }
    case 'clearStep': {
      const result = { ...state.draft.result }
      const stepTimes = { ...state.draft.stepTimes }
      delete result[action.step]
      delete stepTimes[action.step]
      return { ...state, draft: { result, stepTimes, savedId: undefined } }
    }
    case 'resetDraft':
      return { ...state, draft: EMPTY_DRAFT }
    case 'saveDraft': {
      if (Object.keys(state.draft.result).length === 0) return state
      const record: MeasurementRecord = {
        id: action.id,
        measuredAt: latestStepTime(state.draft.stepTimes, action.at),
        result: { ...state.draft.result },
        stepTimes: { ...state.draft.stepTimes },
      }
      return {
        ...state,
        history: mergeRecords(state.history, [record]).merged,
        draft: { ...state.draft, savedId: action.id },
      }
    }
    case 'loadRecordToDraft':
      return {
        ...state,
        draft: {
          result: { ...action.record.result },
          stepTimes: { ...action.record.stepTimes },
          savedId: action.record.id,
        },
      }
    case 'deleteRecord':
      return {
        ...state,
        history: state.history.filter((record) => record.id !== action.id),
        draft: state.draft.savedId === action.id ? { ...state.draft, savedId: undefined } : state.draft,
      }
    case 'deleteAllRecords':
      return { ...state, history: [], draft: { ...state.draft, savedId: undefined } }
    case 'importRecords':
      return { ...state, history: mergeRecords(state.history, action.records).merged }
    case 'updateSettings':
      return {
        ...state,
        settings: sanitizeSettings({
          ...state.settings,
          ...action.settings,
          tunable: { ...state.settings.tunable, ...action.settings.tunable },
        }),
      }
    case 'resetSettings':
      return { ...state, settings: DEFAULT_SETTINGS }
  }
}

export const STORAGE_KEYS = {
  history: 'voicematch:v1:history',
  draft: 'voicematch:v1:draft',
  settings: 'voicematch:v1:settings',
} as const

function readJson(storage: SafeStorage, key: string): unknown {
  const text = storage.get(key)
  if (text === null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function loadState(storage: SafeStorage): AppState {
  return {
    history: mergeRecords([], parseRecords(readJson(storage, STORAGE_KEYS.history))).merged,
    draft: parseDraft(readJson(storage, STORAGE_KEYS.draft)),
    settings: sanitizeSettings(readJson(storage, STORAGE_KEYS.settings)),
  }
}

/** 保存に失敗したキーがあれば false。 */
export function persistState(storage: SafeStorage, state: AppState, previous?: AppState): boolean {
  let ok = true
  if (!previous || previous.history !== state.history) {
    ok = storage.set(STORAGE_KEYS.history, JSON.stringify(state.history)) && ok
  }
  if (!previous || previous.draft !== state.draft) {
    ok = storage.set(STORAGE_KEYS.draft, JSON.stringify(state.draft)) && ok
  }
  if (!previous || previous.settings !== state.settings) {
    ok = storage.set(STORAGE_KEYS.settings, JSON.stringify(state.settings)) && ok
  }
  return ok
}

