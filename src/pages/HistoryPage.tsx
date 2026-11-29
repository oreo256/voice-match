import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { TrendChart, type TrendSeries } from '../components/charts/TrendChart'
import { Badge, Button, Card, EmptyState, Legend, Notice, PageHeader, SectionTitle } from '../components/ui'
import { STEPS } from '../config/steps'
import { formatDateTime, formatNote, formatShortDate } from '../lib/format'
import { midiToNoteName } from '../lib/music/notes'
import { formatSigned } from '../lib/music/range'
import { hrefFor } from '../lib/router'
import { parseHistoryExport, serializeHistory, summarize, type MeasurementRecord } from '../lib/storage/records'
import { COLORS } from '../lib/theme'
import { useAppState } from '../state/AppStateContext'

function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function fileStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

function DiffCell({ current, previous }: { current: number | undefined; previous: number | undefined }) {
  if (current === undefined || previous === undefined) return <span className="text-muted">—</span>
  const diff = current - previous
  const tone = diff === 0 ? 'text-muted' : diff > 0 ? 'text-chest' : 'text-falsetto'
  return <span className={`font-semibold tabular ${tone}`}>{formatSigned(diff, '半音')}</span>
}

export function HistoryPage() {
  const { history, deleteRecord, deleteAllRecords, importRecords } = useAppState()
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger' | 'warn'; text: string } | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [newerId, setNewerId] = useState<string | null>(null)
  const [olderId, setOlderId] = useState<string | null>(null)

  // 時系列(古い順)。グラフはこの順で並べる
  const chronological = useMemo(() => [...history].reverse(), [history])
  const labels = chronological.map((record) => formatShortDate(record.measuredAt))

  const allNoteSeries: TrendSeries[] = [
    { key: 'lowest', label: '最低音', color: COLORS.lowest, marker: 'diamond', values: chronological.map((r) => r.result.lowest ?? null) },
    { key: 'chest', label: '地声の最高音', color: COLORS.chest, marker: 'circle', values: chronological.map((r) => r.result.chestHighest ?? null) },
    { key: 'falsetto', label: '裏声の最高音', color: COLORS.falsetto, marker: 'square', values: chronological.map((r) => r.result.falsettoHighest ?? null) },
  ]
  const noteSeries = allNoteSeries.filter((series) => series.values.some((value) => value !== null))

  const allWidthSeries: TrendSeries[] = [
    { key: 'chest-width', label: '地声の音域幅', color: COLORS.chest, marker: 'circle', values: chronological.map((r) => summarize(r.result).chestWidth) },
    {
      key: 'full-width',
      label: '裏声を含む音域幅',
      color: COLORS.falsetto,
      marker: 'square',
      values: chronological.map((r) => (r.result.falsettoHighest !== undefined ? summarize(r.result).fullWidth : null)),
    },
  ]
  const widthSeries = allWidthSeries.filter((series) => series.values.some((value) => value !== null))

  const newer: MeasurementRecord | undefined = history.find((r) => r.id === newerId) ?? history[0]
  const older: MeasurementRecord | undefined = history.find((r) => r.id === olderId) ?? history[1]

  const handleExport = () => {
    downloadText(`voice-match-history-${fileStamp()}.json`, serializeHistory(history))
    setMessage({ tone: 'success', text: `${history.length}件の履歴をエクスポートしました。` })
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // 同じファイルをもう一度選べるようにする
    if (!file) return
    try {
      const parsed = parseHistoryExport(await file.text())
      if (!parsed.ok) {
        setMessage({ tone: 'danger', text: parsed.message })
        return
      }
      const added = importRecords(parsed.records)
      const duplicated = parsed.records.length - added
      const details = [
        `${added}件を追加しました。`,
        duplicated > 0 ? `${duplicated}件は登録済みのためスキップしました。` : '',
        parsed.skipped > 0 ? `${parsed.skipped}件は形式が正しくないため読み込めませんでした。` : '',
      ]
        .filter(Boolean)
        .join('')
      setMessage({ tone: parsed.skipped > 0 ? 'warn' : 'success', text: details })
    } catch {
      setMessage({ tone: 'danger', text: 'ファイルを読み込めませんでした。もう一度お試しください。' })
    }
  }

  return (
    <>
      <PageHeader
        title="測定履歴"
        description="測定結果はこの端末のブラウザ(localStorage)にだけ保存されます。アカウント登録は不要です。"
        actions={
          <>
            <Button icon="download" onClick={handleExport} disabled={history.length === 0}>
              エクスポート
            </Button>
            <Button icon="upload" onClick={() => fileRef.current?.click()}>
              インポート
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              aria-label="履歴のJSONファイルを選択"
              onChange={(event) => void handleImport(event)}
            />
          </>
        }
      />

      <div className="space-y-4">
        {message && (
          <Notice tone={message.tone} role="status">
            {message.text}
          </Notice>
        )}

        {history.length === 0 ? (
          <EmptyState
            title="保存された測定結果はまだありません"
            action={
              <a
                href={hrefFor('/measure')}
                className="inline-flex min-h-11 items-center rounded-xl bg-chest px-4 font-semibold text-[#06101f] hover:brightness-110"
              >
                声域測定へ
              </a>
            }
          >
            声域測定のあと、測定結果ページの「履歴に保存」を押すと、ここに記録されます。以前エクスポートしたJSONを読み込むこともできます。
          </EmptyState>
        ) : (
          <>
            <Card aria-labelledby="trend-title">
              <SectionTitle id="trend-title">音の推移</SectionTitle>
              {noteSeries.length > 0 && (
                <>
                  <TrendChart
                    labels={labels}
                    series={noteSeries}
                    formatY={(value) => midiToNoteName(value)}
                    height={260}
                    ariaLabel="最低音・地声の最高音・裏声の最高音の推移グラフ"
                  />
                  <div className="mt-2">
                    <Legend items={noteSeries.map((series) => ({ color: series.color, label: `${series.label}(${series.marker === 'circle' ? '●' : series.marker === 'square' ? '■' : '◆'})` }))} />
                  </div>
                </>
              )}
              {chronological.length === 1 && <p className="mt-2 text-xs text-muted">測定結果が1件のため、点で表示しています。測定を重ねると推移が見えてきます。</p>}
            </Card>

            {widthSeries.length > 0 && (
              <Card aria-labelledby="width-trend-title">
                <SectionTitle id="width-trend-title">音域幅の変化(半音数)</SectionTitle>
                <TrendChart
                  labels={labels}
                  series={widthSeries}
                  formatY={(value) => `${value}`}
                  yStepOptions={[1, 2, 3, 5, 6, 10]}
                  height={200}
                  ariaLabel="音域幅(半音数)の変化グラフ"
                />
                <div className="mt-2">
                  <Legend items={widthSeries.map((series) => ({ color: series.color, label: `${series.label}(${series.marker === 'circle' ? '●' : '■'})` }))} />
                </div>
              </Card>
            )}

            {history.length >= 2 && newer && older && (
              <Card aria-labelledby="compare-title">
                <SectionTitle id="compare-title">過去の測定結果との比較</SectionTitle>
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm text-muted">
                    新しい方
                    <select
                      value={newer.id}
                      onChange={(event) => setNewerId(event.target.value)}
                      className="mt-1 block min-h-10 w-full rounded-lg border border-border-strong bg-surface-2 px-3 text-text"
                    >
                      {history.map((record) => (
                        <option key={record.id} value={record.id}>
                          {formatDateTime(record.measuredAt)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm text-muted">
                    比べる過去の結果
                    <select
                      value={older.id}
                      onChange={(event) => setOlderId(event.target.value)}
                      className="mt-1 block min-h-10 w-full rounded-lg border border-border-strong bg-surface-2 px-3 text-text"
                    >
                      {history.map((record) => (
                        <option key={record.id} value={record.id}>
                          {formatDateTime(record.measuredAt)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="scroll-thin overflow-x-auto" role="region" aria-label="比較表(横にスクロールできます)" tabIndex={0}>
                  <table className="w-full min-w-[30rem] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted">
                        <th scope="col" className="py-2 pr-3 font-medium">項目</th>
                        <th scope="col" className="py-2 pr-3 font-medium">過去</th>
                        <th scope="col" className="py-2 pr-3 font-medium">新しい方</th>
                        <th scope="col" className="py-2 font-medium">変化</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {STEPS.map((step) => (
                        <tr key={step.id}>
                          <th scope="row" className="py-2.5 pr-3 text-left font-normal text-muted">{step.title}</th>
                          <td className="py-2.5 pr-3 tabular">{older.result[step.id] !== undefined ? formatNote(older.result[step.id]!) : '—'}</td>
                          <td className="py-2.5 pr-3 tabular">{newer.result[step.id] !== undefined ? formatNote(newer.result[step.id]!) : '—'}</td>
                          <td className="py-2.5">
                            <DiffCell current={newer.result[step.id]} previous={older.result[step.id]} />
                          </td>
                        </tr>
                      ))}
                      {(
                        [
                          ['地声の音域幅', summarize(older.result).chestWidth, summarize(newer.result).chestWidth],
                          ['裏声を含む音域幅', older.result.falsettoHighest !== undefined ? summarize(older.result).fullWidth : null, newer.result.falsettoHighest !== undefined ? summarize(newer.result).fullWidth : null],
                        ] as const
                      ).map(([label, before, after]) => (
                        <tr key={label}>
                          <th scope="row" className="py-2.5 pr-3 text-left font-normal text-muted">{label}</th>
                          <td className="py-2.5 pr-3 tabular">{before !== null ? `${before}半音` : '—'}</td>
                          <td className="py-2.5 pr-3 tabular">{after !== null ? `${after}半音` : '—'}</td>
                          <td className="py-2.5">
                            {before !== null && after !== null ? (
                              <span className={`font-semibold tabular ${after === before ? 'text-muted' : after > before ? 'text-chest' : 'text-falsetto'}`}>
                                {formatSigned(after - before, '半音')}
                              </span>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-muted">+は高く(広く)なった、−は低く(狭く)なったことを表します。</p>
              </Card>
            )}

            <section aria-labelledby="list-title">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <SectionTitle id="list-title">測定結果の一覧({history.length}件)</SectionTitle>
                {confirmAll ? (
                  <div className="flex flex-wrap items-center gap-2" role="alert">
                    <span className="text-sm text-danger">すべての履歴を削除します。元に戻せません。</span>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        deleteAllRecords()
                        setConfirmAll(false)
                        setMessage({ tone: 'success', text: 'すべての履歴を削除しました。' })
                      }}
                    >
                      削除する
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmAll(false)}>
                      キャンセル
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" icon="trash" onClick={() => setConfirmAll(true)}>
                    すべて削除
                  </Button>
                )}
              </div>
              <ul className="space-y-2">
                {history.map((record) => {
                  const summary = summarize(record.result)
                  return (
                    <li key={record.id} className="rounded-2xl border border-border bg-surface p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold tabular">{formatDateTime(record.measuredAt)}</p>
                          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                            <div className="flex gap-1.5">
                              <dt className="text-muted">最低音</dt>
                              <dd className="font-semibold tabular text-chest">{record.result.lowest !== undefined ? midiToNoteName(record.result.lowest) : '—'}</dd>
                            </div>
                            <div className="flex gap-1.5">
                              <dt className="text-muted">地声最高音</dt>
                              <dd className="font-semibold tabular text-chest">{record.result.chestHighest !== undefined ? midiToNoteName(record.result.chestHighest) : '—'}</dd>
                            </div>
                            <div className="flex gap-1.5">
                              <dt className="text-muted">裏声最高音</dt>
                              <dd className="font-semibold tabular text-falsetto">{record.result.falsettoHighest !== undefined ? midiToNoteName(record.result.falsettoHighest) : '—'}</dd>
                            </div>
                          </dl>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {summary.chestWidth !== null && <Badge tone="chest">地声 {summary.chestWidth}半音</Badge>}
                            {record.result.falsettoHighest !== undefined && summary.fullWidth !== null && (
                              <Badge tone="falsetto">裏声含む {summary.fullWidth}半音</Badge>
                            )}
                            {summary.comfortWidth !== null && <Badge tone="comfort">無理なく {summary.comfortWidth}半音</Badge>}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={hrefFor('/result', record.id)}
                            className="inline-flex min-h-9 items-center rounded-xl border border-border-strong bg-surface-2 px-3 text-sm font-semibold hover:bg-surface-3"
                          >
                            結果を見る
                          </a>
                          {confirmId === record.id ? (
                            <>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => {
                                  deleteRecord(record.id)
                                  setConfirmId(null)
                                }}
                              >
                                削除する
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                                キャンセル
                              </Button>
                            </>
                          ) : (
                            <Button size="sm" variant="ghost" icon="trash" onClick={() => setConfirmId(record.id)} aria-label={`${formatDateTime(record.measuredAt)}の測定結果を削除`}>
                              削除
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}

        <Notice tone="info" title="データの保管について">
          履歴はブラウザのlocalStorageにだけ保存され、外部のサーバーには送信されません。ブラウザのサイトデータを消去すると履歴も消えるので、大切な記録はエクスポートして保管してください。
        </Notice>
      </div>
    </>
  )
}
