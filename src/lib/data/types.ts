/** アーティスト・楽曲データの型。音はすべてMIDIノート番号で保持する。 */

/**
 * 楽曲の音域データの確かさ。
 * - supervised: 出典サイト上で人手の監修が確認できる
 * - partial: 一部の値だけ監修されている
 * - analysis: 周波数解析による推定値のみ(実際の音域とずれる可能性がある)
 */
export type DataQuality = 'supervised' | 'partial' | 'analysis'

export const DATA_QUALITY_LABELS: Readonly<Record<DataQuality, string>> = {
  supervised: '監修あり',
  partial: '一部監修',
  analysis: '自動解析(参考値)',
}

export interface Source {
  label: string
  url: string
  /** この出典について補足(何が書かれていて、何が書かれていないか) */
  note?: string
}

/**
 * アーティスト本人の「実際の発声限界」。
 * 楽曲で使われている音域とは別物。信頼できる出典で確認できた値だけを入れ、
 * 確認できないものは null(= 未確認)のままにする。
 */
export interface ActualLimits {
  lowest: number | null
  chestHighest: number | null
  falsettoHighest: number | null
  /** 値を入れた場合の出典 */
  sources: Source[]
}

export interface Artist {
  id: string
  name: string
  /** 所属グループ(ソロなら null) */
  group: string | null
  /** 楽曲データ上でクレジットされる名義(例: 井口理 → "King Gnu") */
  creditedNames: string[]
  actualLimits: ActualLimits
  /** 調査に使った出典 */
  sources: Source[]
  /** データの補足説明・注意事項 */
  notes: string[]
  /** 調査日(YYYY-MM-DD) */
  researchedAt: string
}

export interface Song {
  id: string
  title: string
  /** クレジット上のアーティスト名(例: "King Gnu") */
  artist: string
  /**
   * この楽曲の歌唱者として音域を集計するアーティストのID。
   * 歌唱者が確認できない場合は省略する(どのアーティストの集計にも含めない)。
   */
  vocalistId?: string
  /** 歌唱パートに関する補足 */
  vocalNote?: string
  /** 楽曲上の最低音 */
  lowest: number
  /** 地声の最高音(判明している場合のみ) */
  chestHighest?: number
  /** 裏声の最高音(判明している場合のみ) */
  falsettoHighest?: number
  /** 地声・裏声を区別しない最高音 */
  highest?: number
  quality: DataQuality
  sourceUrl: string
  note?: string
  /** 調査日(YYYY-MM-DD) */
  researchedAt: string
}
