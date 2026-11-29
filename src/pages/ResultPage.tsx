import { useMemo } from 'react'
import { PianoKeyboard } from '../components/charts/PianoKeyboard'
import { Button, Card, EmptyState, Legend, Notice, PageHeader, SectionTitle } from '../components/ui'
import { STEPS } from '../config/steps'
import { formatDateTime, formatFrequency, formatNote } from '../lib/format'
import { keyboardRangesFor } from '../lib/keyboardRanges'
import { useTonePlayer } from '../lib/hooks/useTonePlayer'
import { midiToKaraokeLabel } from '../lib/music/karaoke'
import { midiToNoteName } from '../lib/music/notes'
import { semitonesToOctaves } from '../lib/music/range'
import { hrefFor, useRoute } from '../lib/router'
import {
  latestStepTime,
  summarize,
  validateResult,
  type MeasurementResult,
  type MeasurementRecord,
} from '../lib/storage/records'
import { COLORS } from '../lib/theme'
import { useAppState } from '../state/AppStateContext'

interface ResultSource {
  result: MeasurementResult
  stepTimes: MeasurementRecord['stepTimes']
  measuredAt: string
  /** 履歴に保存済みか */
  saved: boolean
  isDraft: boolean
}

function NoteStat({ label, midi, tone }: { label: string; midi: number | undefined; tone: 'chest' | 'falsetto' | 'comfort' | 'neutral' }) {
  const color = { chest: 'text-chest', falsetto: 'text-falsetto', comfort: 'text-comfort', neutral: 'text-text' }[tone]
  return (
    <div className="rounded-xl border border-border bg-surface-2 p-4">
      <p className="text-xs text-muted">{label}</p>
      {midi !== undefined ? (
        <>
          <p className={`mt-1 text-3xl font-bold tabular sm:text-4xl ${color}`}>{midiToNoteName(midi)}</p>
          <p className="mt-1 text-sm text-muted">
            {midiToKaraokeLabel(midi)} ・ {formatFrequency(midi)}
          </p>
        </>
      ) : (
        <p className="mt-2 text-lg text-muted">未測定</p>
      )}
    </div>
  )
}

function WidthRow({ label, semitones }: { label: string; semitones: number | null }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3 last:border-b-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right">
        {semitones === null ? (
          <span className="text-muted">—(測定が必要です)</span>
        ) : (
          <>
            <span className="text-xl font-bold tabular">{semitones}</span>
            <span className="ml-1 text-sm text-muted">半音</span>
            <span className="ml-3 text-sm text-text/90 tabular">{semitonesToOctaves(semitones).toFixed(2)} オクターブ</span>
          </>
        )}
      </dd>
    </div>
  )
}

export function ResultPage({ recordId }: { recordId?: string }) {
  const { draft, history, settings, saveDraft, updateSettings, loadRecordToDraft } = useAppState()
  const { navigate } = useRoute()
  const play = useTonePlayer(settings.toneVolume)

  const source = useMemo<ResultSource | 'missing' | null>(() => {
    if (recordId) {
      const record = history.find((item) => item.id === recordId)
      if (!record) return 'missing'
      return { result: record.result, stepTimes: record.stepTimes, measuredAt: record.measuredAt, saved: true, isDraft: false }
    }
    if (Object.keys(draft.result).length > 0) {
      return {
        result: draft.result,
        stepTimes: draft.stepTimes,
        measuredAt: latestStepTime(draft.stepTimes, ''),
        saved: draft.savedId !== undefined,
        isDraft: true,
      }
    }
    const latest = history[0]
    if (latest) {
      return { result: latest.result, stepTimes: latest.stepTimes, measuredAt: latest.measuredAt, saved: true, isDraft: false }
    }
    return null
  }, [recordId, draft, history])

  if (source === null || source === 'missing') {
    return (
      <>
        <PageHeader title="測定結果" />
        <EmptyState
          title={source === 'missing' ? 'この測定結果は見つかりませんでした(削除された可能性があります)' : 'まだ測定結果がありません'}
          action={
            <Button variant="primary" icon="measure" onClick={() => navigate('/measure')}>
              声域測定へ
            </Button>
          }
        >
          声域測定で「地声の最低音」「地声の最高音」「裏声の最高音」を測定すると、ここに結果が表示されます。
        </EmptyState>
      </>
    )
  }

  const { result } = source
  const summary = summarize(result)
  const warnings = validateResult(result)
  const { ranges, markers, from, to } = keyboardRangesFor(result)
  const record = recordId ? history.find((item) => item.id === recordId) : undefined

  const onSave = () => {
    saveDraft()
  }

  return (
    <>
      <PageHeader
        title="測定結果"
        description={
          <>
            測定日時: <span className="text-text">{formatDateTime(source.measuredAt)}</span>
            {source.isDraft && !source.saved && '(未保存)'}
          </>
        }
        actions={
          <>
            {source.isDraft && !source.saved && (
              <Button variant="primary" icon="check" onClick={onSave}>
                履歴に保存
              </Button>
            )}
            {record && (
              <Button
                variant="secondary"
                icon="refresh"
                onClick={() => {
                  loadRecordToDraft(record)
                  navigate('/measure')
                }}
              >
                この結果を元に再測定
              </Button>
            )}
            {!record && (
              <Button variant="secondary" icon="measure" onClick={() => navigate('/measure')}>
                再測定する
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4">
        {source.isDraft && source.saved && (
          <Notice tone="success" title="履歴に保存しました" role="status">
            <a className="underline underline-offset-2" href={hrefFor('/history')}>
              測定履歴
            </a>
            で、過去の結果との比較や推移を確認できます。
          </Notice>
        )}
        {source.isDraft && !source.saved && (
          <Notice tone="info" title="この結果はまだ保存されていません">
            「履歴に保存」を押すと、この端末のブラウザに保存され、あとから推移や過去の結果との比較ができます。
          </Notice>
        )}
        {warnings.length > 0 && (
          <Notice tone="warn" title="測定結果に確認したい点があります">
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <a className="mt-1 inline-block underline underline-offset-2" href={hrefFor('/measure')}>
              声域測定で測定し直す
            </a>
          </Notice>
        )}

        <section aria-label="測定した音" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <NoteStat label="最低音(地声)" midi={result.lowest} tone="chest" />
          <NoteStat label="地声の最高音" midi={result.chestHighest} tone="chest" />
          <NoteStat label="裏声の最高音" midi={result.falsettoHighest} tone="falsetto" />
          <div className="rounded-xl border border-border bg-surface-2 p-4">
            <p className="text-xs text-muted">無理なく歌える音域</p>
            {result.comfortLow !== undefined || result.comfortHigh !== undefined ? (
              <p className="mt-1 text-2xl font-bold leading-snug tabular text-comfort">
                {result.comfortLow !== undefined ? midiToNoteName(result.comfortLow) : '未測定'}
                <span className="mx-1 text-muted">〜</span>
                {result.comfortHigh !== undefined ? midiToNoteName(result.comfortHigh) : '未測定'}
              </p>
            ) : (
              <p className="mt-2 text-lg text-muted">未測定(任意)</p>
            )}
            {(result.comfortLow !== undefined || result.comfortHigh !== undefined) && (
              <p className="mt-1 text-sm text-muted">
                {result.comfortLow !== undefined ? midiToKaraokeLabel(result.comfortLow) : '—'} 〜{' '}
                {result.comfortHigh !== undefined ? midiToKaraokeLabel(result.comfortHigh) : '—'}
              </p>
            )}
          </div>
        </section>

        <Card aria-labelledby="width-title">
          <SectionTitle id="width-title">音域幅</SectionTitle>
          <dl>
            <WidthRow label="地声の音域幅(最低音〜地声の最高音)" semitones={summary.chestWidth} />
            <WidthRow label="裏声を含めた音域幅(最低音〜裏声の最高音)" semitones={result.falsettoHighest !== undefined ? summary.fullWidth : null} />
            <WidthRow label="無理なく歌える音域の幅" semitones={summary.comfortWidth} />
          </dl>
        </Card>

        <Card aria-labelledby="keyboard-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SectionTitle id="keyboard-title">鍵盤で見る音域</SectionTitle>
            <label className="flex items-center gap-3 text-sm text-muted">
              試聴音量
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.toneVolume}
                onChange={(event) => updateSettings({ toneVolume: Number(event.target.value) })}
                className="h-2 w-32 accent-chest sm:w-40"
                aria-valuetext={`${Math.round(settings.toneVolume * 100)}%`}
              />
              <span className="w-10 text-right tabular text-text">{Math.round(settings.toneVolume * 100)}%</span>
            </label>
          </div>
          <PianoKeyboard ranges={ranges} markers={markers} from={from} to={to} onPlay={play} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Legend
              items={[
                { color: COLORS.chest, label: '地声音域' },
                { color: COLORS.falsetto, label: '地声の最高音を超える裏声域' },
                { color: COLORS.comfort, label: '無理なく歌える音域(鍵盤の下側の帯)' },
              ]}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            鍵盤をクリック(タップ)すると、その音を鳴らして試聴できます。キーボードでは、鍵盤にフォーカスして←→キーで音を選び、EnterまたはSpaceで鳴らせます。音量は控えめにしています。
          </p>
        </Card>

        <Card aria-labelledby="detail-title">
          <SectionTitle id="detail-title">項目ごとの測定日時</SectionTitle>
          <ul className="divide-y divide-border text-sm">
            {STEPS.map((step) => {
              const value = result[step.id]
              const at = source.stepTimes[step.id]
              return (
                <li key={step.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="text-muted">{step.title}</span>
                  <span className="tabular">
                    {value !== undefined ? (
                      <>
                        <span className="font-semibold">{formatNote(value)}</span>
                        <span className="ml-3 text-muted">{at ? formatDateTime(at) : ''}</span>
                      </>
                    ) : (
                      <span className="text-muted">未測定</span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>

        <div className="flex flex-wrap gap-2">
          <a
            href={hrefFor('/artists')}
            className="inline-flex min-h-11 items-center rounded-xl border border-border-strong bg-surface-2 px-4 font-semibold hover:bg-surface-3"
          >
            アーティストと比較する
          </a>
          <a
            href={hrefFor('/songs')}
            className="inline-flex min-h-11 items-center rounded-xl border border-border-strong bg-surface-2 px-4 font-semibold hover:bg-surface-3"
          >
            歌える曲・キーを調べる
          </a>
        </div>
      </div>
    </>
  )
}
