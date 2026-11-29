import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { createSafeStorage } from '../lib/storage/safeStorage'
import { createRecordId, mergeRecords, type MeasurementRecord, type StepId } from '../lib/storage/records'
import { AppStateContext, type AppStateApi } from './AppStateContext'
import { loadState, persistState, reducer, type AppState } from './store'

export function AppStateProvider({ children }: { children: ReactNode }) {
  // localStorage は最初の1回だけ判定する
  const [storage] = useState(() => createSafeStorage())
  const [state, dispatch] = useReducer(reducer, storage, loadState)
  const [storageWriteFailed, setStorageWriteFailed] = useState(false)

  // 初期状態は読み込んだ内容そのものなので、最初の描画では書き込まない
  const previous = useRef<AppState>(state)
  useEffect(() => {
    if (previous.current === state) return
    const ok = persistState(storage, state, previous.current)
    previous.current = state
    // 保存できる環境で失敗した場合のみ警告する(元から使えない環境は storageAvailable で別に案内する)
    setStorageWriteFailed(storage.available && !ok)
  }, [state, storage])

  // コールバックから最新の状態を読むための参照(描画中ではなく、描画後に更新する)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const setStep = useCallback(
    (step: StepId, midi: number) => dispatch({ type: 'setStep', step, midi, at: new Date().toISOString() }),
    [],
  )
  const clearStep = useCallback((step: StepId) => dispatch({ type: 'clearStep', step }), [])
  const resetDraft = useCallback(() => dispatch({ type: 'resetDraft' }), [])
  const saveDraft = useCallback(() => {
    if (Object.keys(stateRef.current.draft.result).length === 0) return null
    const id = createRecordId()
    dispatch({ type: 'saveDraft', id, at: new Date().toISOString() })
    return id
  }, [])
  const loadRecordToDraft = useCallback(
    (record: MeasurementRecord) => dispatch({ type: 'loadRecordToDraft', record }),
    [],
  )
  const deleteRecord = useCallback((id: string) => dispatch({ type: 'deleteRecord', id }), [])
  const deleteAllRecords = useCallback(() => dispatch({ type: 'deleteAllRecords' }), [])
  const importRecords = useCallback((records: MeasurementRecord[]) => {
    const { added } = mergeRecords(stateRef.current.history, records)
    dispatch({ type: 'importRecords', records })
    return added
  }, [])
  const updateSettings = useCallback(
    (settings: Partial<AppState['settings']>) => dispatch({ type: 'updateSettings', settings }),
    [],
  )
  const resetSettings = useCallback(() => dispatch({ type: 'resetSettings' }), [])

  const value = useMemo<AppStateApi>(
    () => ({
      history: state.history,
      draft: state.draft,
      settings: state.settings,
      storageAvailable: storage.available,
      storageWriteFailed,
      setStep,
      clearStep,
      resetDraft,
      saveDraft,
      loadRecordToDraft,
      deleteRecord,
      deleteAllRecords,
      importRecords,
      updateSettings,
      resetSettings,
    }),
    [
      state,
      storage.available,
      storageWriteFailed,
      setStep,
      clearStep,
      resetDraft,
      saveDraft,
      loadRecordToDraft,
      deleteRecord,
      deleteAllRecords,
      importRecords,
      updateSettings,
      resetSettings,
    ],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}
