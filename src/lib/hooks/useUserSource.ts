import { useMemo, useState } from 'react'
import type { UserRange } from '../music/keyfit'
import { formatDateTime } from '../format'
import { latestStepTime, toUserRange, type MeasurementResult } from '../storage/records'
import { useAppState } from '../../state/AppStateContext'

export interface UserSourceOption {
  id: string
  label: string
  result: MeasurementResult
  measuredAt: string | null
}

export const DRAFT_SOURCE_ID = 'draft'

/**
 * アーティスト比較・楽曲検索で使う「あなたの音域」の候補。
 * 現在の測定結果(未保存を含む)と、保存済みの履歴から選べる。
 */
export function useUserSource() {
  const { draft, history } = useAppState()
  const [selectedId, setSelectedId] = useState<string>(DRAFT_SOURCE_ID)

  const options = useMemo<UserSourceOption[]>(() => {
    const list: UserSourceOption[] = []
    if (Object.keys(draft.result).length > 0) {
      list.push({
        id: DRAFT_SOURCE_ID,
        label: draft.savedId ? '現在の測定結果(保存済み)' : '現在の測定結果(未保存)',
        result: draft.result,
        measuredAt: latestStepTime(draft.stepTimes, ''),
      })
    }
    for (const record of history) {
      list.push({
        id: record.id,
        label: `履歴 ${formatDateTime(record.measuredAt)}`,
        result: record.result,
        measuredAt: record.measuredAt,
      })
    }
    return list
  }, [draft, history])

  // 選択中の候補が消えた場合(履歴の削除など)は、先頭の候補に切り替える
  const selected = options.find((option) => option.id === selectedId) ?? options[0] ?? null
  const userRange: UserRange | null = selected ? toUserRange(selected.result) : null

  return { options, selected, selectedId: selected?.id ?? DRAFT_SOURCE_ID, setSelectedId, userRange }
}
