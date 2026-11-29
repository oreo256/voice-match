import { useCallback, useMemo, useRef, useState } from 'react'
import { PitchReadout } from '../components/audio/LiveMeters'
import { SignalHint } from '../components/audio/SignalHint'
import { PitchHistoryChart } from '../components/charts/PitchHistoryChart'
import { Badge, Button, Card, ErrorNotice, Notice, PageHeader, SectionTitle } from '../components/ui'
import { STEPS, findStep, type StepDefinition } from '../config/steps'
import { RangeTracker } from '../lib/audio/rangeTracker'
import type { FrameResult } from '../lib/audio/pitchPipeline'
import { checkMicrophoneSupport } from '../lib/env'
import { formatNote } from '../lib/format'
import { useLiveAnalysis } from '../lib/hooks/useLiveAnalysis'
import { midiToKaraokeLabel } from '../lib/music/karaoke'
import { midiToNoteName } from '../lib/music/notes'
import { hrefFor, useRoute } from '../lib/router'
import { validateResult, type StepId } from '../lib/storage/records'
import { COLORS } from '../lib/theme'
import { useAppState } from '../state/AppStateContext'

const KIND_TONE = { chest: 'chest', falsetto: 'falsetto', comfort: 'comfort' } as const
const KIND_COLOR = { chest: COLORS.chest, falsetto: COLORS.falsetto, comfort: COLORS.comfort } as const

type Finish = { kind: 'saved'; step: StepId; midi: number } | { kind: 'none' } | null

function nextStepId(current: StepId, result: Partial<Record<StepId, number>>): StepId | null {
  const order = STEPS.map((step) => step.id)
  const after = order.slice(order.indexOf(current) + 1)
  // 次の「未測定」の項目を優先し、無ければ何も提案しない
  return after.find((id) => result[id] === undefined) ?? null
}

export function MeasurePage() {
  const { settings, draft, setStep, clearStep } = useAppState()
  const { navigate } = useRoute()
  const unsupported = useMemo(() => checkMicrophoneSupport(), [])

  const [activeId, setActiveId] = useState<StepId>(() => STEPS.find((s) => draft.result[s.id] === undefined)?.id ?? 'lowest')
  const step = findStep(activeId)

  const trackerRef = useRef(new RangeTracker(step.direction))
  const [best, setBest] = useState<number | null>(null)
  const [lastStable, setLastStable] = useState<number | null>(null)
  const [finish, setFinish] = useState<Finish>(null)

  const onFrame = useCallback((frame: FrameResult) => {
    if (frame.stable) setLastStable(frame.stable.midi)
    if (trackerRef.current.update(frame.stable)) setBest(trackerRef.current.best)
  }, [])

  const live = useLiveAnalysis({ tunable: settings.tunable, onFrame })
  const running = live.status === 'running'
  const starting = live.status === 'starting'
  const error = unsupported ?? live.error

  const resetTracker = (target: StepDefinition) => {
    trackerRef.current = new RangeTracker(target.direction)
    setBest(null)
    setLastStable(null)
  }

  const begin = async () => {
    resetTracker(step)
    setFinish(null)
    await live.start()
  }

  const commit = async () => {
    await live.stop()
    const result = trackerRef.current.best
    if (result === null) {
      setFinish({ kind: 'none' })
      return
    }
    setStep(step.id, result)
    setFinish({ kind: 'saved', step: step.id, midi: result })
  }

  const discard = async () => {
    await live.stop()
    resetTracker(step)
    setFinish(null)
  }

  const selectStep = async (id: StepId) => {
    if (id === activeId) return
    if (running || starting) await live.stop()
    const target = findStep(id)
    resetTracker(target)
    setFinish(null)
    setActiveId(id)
  }

  const measuredCount = STEPS.filter((s) => draft.result[s.id] !== undefined).length
  const requiredDone = STEPS.filter((s) => !s.optional).every((s) => draft.result[s.id] !== undefined)
  const warnings = validateResult(draft.result)
  const stored = draft.result[step.id]
  const directionLabel = step.direction === 'lowest' ? '最低音' : '最高音'
  const upcoming = finish?.kind === 'saved' ? nextStepId(finish.step, draft.result) : null

  return (
    <>
      <PageHeader
        title="声域測定"
        description="5つの項目を、それぞれ独立して測定できます。測定したい項目を選んで、マイクに向かって声を出してください。"
        actions={
          <Button variant={requiredDone ? 'primary' : 'secondary'} icon="result" onClick={() => navigate('/result')} disabled={measuredCount === 0}>
            測定結果を見る
          </Button>
        }
      />

      <div className="space-y-4">
        <Notice tone="info" title="無理に高い音・低い音を出す必要はありません">
          苦しくなる手前、声が出しにくくなる手前で止めてください。喉に痛みや違和感があるときは、中止して休んでください。
          地声と裏声は自動判別しないので、測定する項目に合わせて発声の仕方を選んでください。
        </Notice>

        {/* 測定項目の一覧 */}
        <section aria-labelledby="steps-title">
          <h2 id="steps-title" className="sr-only">
            測定項目
          </h2>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((candidate, index) => {
              const value = draft.result[candidate.id]
              const active = candidate.id === activeId
              return (
                <li key={candidate.id}>
                  <button
                    type="button"
                    onClick={() => void selectStep(candidate.id)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex h-full w-full flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                      active ? 'border-chest bg-surface-2' : 'border-border bg-surface hover:bg-surface-2'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2 text-xs text-muted">
                      <span>項目 {index + 1}</span>
                      {candidate.optional && <Badge>任意</Badge>}
                    </span>
                    <span className="text-sm font-semibold leading-snug">{candidate.title}</span>
                    {value !== undefined ? (
                      <span className="mt-auto pt-1">
                        <span className="text-xl font-bold tabular" style={{ color: KIND_COLOR[candidate.kind] }}>
                          {midiToNoteName(value)}
                        </span>
                        <span className="ml-1.5 text-xs text-muted">{midiToKaraokeLabel(value)}</span>
                      </span>
                    ) : (
                      <span className="mt-auto pt-1 text-sm text-muted">未測定</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </section>

        {warnings.length > 0 && (
          <Notice tone="warn" title="測定結果に確認したい点があります">
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </Notice>
        )}

        {/* 選択中の項目 */}
        <Card aria-labelledby="active-step-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={KIND_TONE[step.kind]}>{step.kind === 'chest' ? '地声' : step.kind === 'falsetto' ? '裏声' : '無理なく歌える音域'}</Badge>
                {step.optional && <Badge>任意</Badge>}
              </div>
              <h2 id="active-step-title" className="mt-2 text-xl font-bold">
                {step.title}
              </h2>
              <p className="mt-1 text-sm text-muted">{step.summary}</p>
            </div>
            {stored !== undefined && !running && (
              <div className="text-right">
                <p className="text-xs text-muted">記録済み</p>
                <p className="text-2xl font-bold tabular" style={{ color: KIND_COLOR[step.kind] }}>
                  {midiToNoteName(stored)}
                </p>
                <p className="text-xs text-muted">{midiToKaraokeLabel(stored)}</p>
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">音の出し方・測定方法</h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-text/90">
                {step.instructions.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">ポイント</h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text/90">
                {step.tips.map((text) => (
                  <li key={text}>{text}</li>
                ))}
                <li>音が一瞬だけ触れても記録されません。同じ高さを約{(settings.tunable.stableDurationMs / 1000).toFixed(1)}秒キープすると記録されます。</li>
              </ul>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            {!running ? (
              <Button variant="primary" icon="mic" onClick={() => void begin()} disabled={starting || !!unsupported}>
                {starting ? 'マイクを準備中…' : stored !== undefined ? '再測定する' : '測定を開始'}
              </Button>
            ) : (
              <>
                <Button variant="primary" icon="check" onClick={() => void commit()}>
                  測定を終了して記録する
                </Button>
                <Button variant="secondary" icon="refresh" onClick={() => resetTracker(step)}>
                  記録をリセット
                </Button>
                <Button variant="ghost" icon="stop" onClick={() => void discard()}>
                  破棄して停止
                </Button>
              </>
            )}
            {stored !== undefined && !running && (
              <Button variant="ghost" icon="trash" onClick={() => clearStep(step.id)}>
                この項目を削除
              </Button>
            )}
          </div>
        </Card>

        {error && <ErrorNotice error={error} />}
        <SignalHint signal={live.frame?.signal} running={running} />

        {finish?.kind === 'saved' && (
          <Notice tone="success" title={`${findStep(finish.step).title}を ${formatNote(finish.midi)} として記録しました`} role="status">
            <div className="mt-2 flex flex-wrap gap-2">
              {upcoming && (
                <Button size="sm" variant="secondary" onClick={() => void selectStep(upcoming)}>
                  次の項目へ: {findStep(upcoming).title}
                </Button>
              )}
              <a
                href={hrefFor('/result')}
                className="inline-flex min-h-9 items-center rounded-xl border border-border-strong bg-surface-2 px-3 text-sm font-semibold hover:bg-surface-3"
              >
                測定結果を見る
              </a>
            </div>
          </Notice>
        )}
        {finish?.kind === 'none' && (
          <Notice tone="warn" title="安定した音を検出できなかったため、記録しませんでした" role="status">
            同じ高さで約{(settings.tunable.stableDurationMs / 1000).toFixed(1)}秒、はっきりと声を伸ばしてください。マイクに近づく・静かな場所に移動すると改善する場合があります。
          </Notice>
        )}

        {/* 測定中の表示 */}
        {(running || starting) && (
          <>
            <Card aria-labelledby="live-title">
              <SectionTitle id="live-title">測定中</SectionTitle>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-surface-2 p-4">
                  <p className="text-xs text-muted">いま記録されている{directionLabel}</p>
                  <p className="mt-1 text-4xl font-bold tabular" style={{ color: KIND_COLOR[step.kind] }} aria-live="polite">
                    {best !== null ? midiToNoteName(best) : '—'}
                  </p>
                  <p className="text-sm text-muted">{best !== null ? `${midiToKaraokeLabel(best)}` : '安定した音を待っています'}</p>
                </div>
                <div className="rounded-xl border border-border bg-surface-2 p-4">
                  <p className="text-xs text-muted">直近の安定した音</p>
                  <p className="mt-1 text-4xl font-bold tabular">{lastStable !== null ? midiToNoteName(lastStable) : '—'}</p>
                  <p className="text-sm text-muted">{lastStable !== null ? midiToKaraokeLabel(lastStable) : '同じ高さをキープしてください'}</p>
                </div>
              </div>
              <PitchReadout frame={live.frame} running={running} volumeThreshold={settings.tunable.minVolumeDb} compact />
            </Card>

            <Card aria-labelledby="live-chart-title">
              <SectionTitle id="live-chart-title">音程の推移</SectionTitle>
              <PitchHistoryChart
                history={live.history}
                height={220}
                markers={best !== null ? [{ midi: best, label: `記録(${directionLabel})`, color: KIND_COLOR[step.kind] }] : []}
              />
            </Card>
          </>
        )}
      </div>
    </>
  )
}
