import { createContext, useContext } from 'react'
import type { Settings } from './store'
import type { Draft, MeasurementRecord, StepId } from '../lib/storage/records'

export interface AppStateApi {
  history: MeasurementRecord[]
  draft: Draft
  settings: Settings
  /** localStorage に保存できる環境か。false の場合、データはこのタブを閉じると消える。 */
  storageAvailable: boolean
  /** 直近の保存に失敗した(容量超過など) */
  storageWriteFailed: boolean
  setStep: (step: StepId, midi: number) => void
  clearStep: (step: StepId) => void
  resetDraft: () => void
  /** ドラフトを履歴に保存し、そのIDを返す。保存するものが無ければ null。 */
  saveDraft: () => string | null
  loadRecordToDraft: (record: MeasurementRecord) => void
  deleteRecord: (id: string) => void
  deleteAllRecords: () => void
  importRecords: (records: MeasurementRecord[]) => number
  updateSettings: (settings: Partial<Settings>) => void
  resetSettings: () => void
}

export const AppStateContext = createContext<AppStateApi | null>(null)

export function useAppState(): AppStateApi {
  const value = useContext(AppStateContext)
  if (!value) throw new Error('useAppState は AppStateProvider の中で使ってください')
  return value
}
