import type { FrameResult } from '../../lib/audio/pitchPipeline'
import { midiToKaraokeLabel } from '../../lib/music/karaoke'
import { midiToNoteName } from '../../lib/music/notes'

export function CentsMeter({ cents }: { cents: number | null }) {
  const clamped = cents === null ? 0 : Math.max(-50, Math.min(50, cents))
  const position = ((clamped + 50) / 100) * 100
  const inTune = cents !== null && Math.abs(cents) <= 10
  return (
    <div
      role="meter"
      aria-label="音程のずれ"
      aria-valuemin={-50}
      aria-valuemax={50}
      aria-valuenow={cents === null ? 0 : Math.round(cents)}
      aria-valuetext={cents === null ? '検出なし' : `${cents > 0 ? '高い' : cents < 0 ? '低い' : 'ぴったり'} ${Math.abs(Math.round(cents))} cent`}
    >
      <div className="relative h-3 rounded-full bg-surface-3">
        <div className="absolute left-1/2 top-0 h-full w-px bg-border-strong" />
        <div className="absolute left-[40%] top-0 h-full w-[20%] rounded-full bg-comfort/15" aria-hidden="true" />
        {cents !== null && (
          <div
            className={`absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-75 ${
              inTune ? 'bg-comfort' : 'bg-chest'
            }`}
            style={{ left: `${position}%` }}
          />
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted tabular">
        <span>−50</span>
        <span>0 cent</span>
        <span>+50</span>
      </div>
    </div>
  )
}

export function LevelMeter({ volumeDb, threshold }: { volumeDb: number | null; threshold: number }) {
  const MIN = -70
  const toPercent = (db: number) => Math.max(0, Math.min(100, ((db - MIN) / (0 - MIN)) * 100))
  const level = volumeDb === null ? 0 : toPercent(volumeDb)
  const active = volumeDb !== null && volumeDb >= threshold
  return (
    <div
      role="meter"
      aria-label="入力音量"
      aria-valuemin={MIN}
      aria-valuemax={0}
      aria-valuenow={volumeDb === null ? MIN : Math.round(volumeDb)}
      aria-valuetext={volumeDb === null ? '入力なし' : `${Math.round(volumeDb)} デシベル`}
    >
      <div className="relative h-3 overflow-hidden rounded-full bg-surface-3">
        <div
          className={`h-full rounded-full transition-[width] duration-75 ${active ? 'bg-chest' : 'bg-muted/60'}`}
          style={{ width: `${level}%` }}
        />
        <div
          className="absolute top-0 h-full w-0.5 bg-warn"
          style={{ left: `${toPercent(threshold)}%` }}
          title={`検出を開始する音量(${threshold} dB)`}
          aria-hidden="true"
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted tabular">
        <span>小</span>
        <span>{volumeDb === null ? '— dB' : `${Math.round(volumeDb)} dB`}</span>
        <span>大</span>
      </div>
    </div>
  )
}

/** 現在の音名・カラオケ表記・周波数・ずれ・信頼度・音量をまとめて表示する。 */
export function PitchReadout({
  frame,
  running,
  volumeThreshold,
  compact = false,
}: {
  frame: FrameResult | null
  running: boolean
  volumeThreshold: number
  compact?: boolean
}) {
  const note = frame?.note ?? null
  const hasPitch = note !== null && frame !== null
  const karaoke = hasPitch ? midiToKaraokeLabel(note) : null
  const clarityPercent = frame && frame.reason === 'ok' ? Math.round(frame.clarity * 100) : null

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
        <div
          className={`font-bold leading-none tracking-tight tabular ${compact ? 'text-6xl' : 'text-7xl sm:text-8xl'} ${
            hasPitch ? 'text-text' : 'text-border-strong'
          }`}
          aria-hidden="true"
        >
          {hasPitch ? midiToNoteName(note) : '—'}
        </div>
        <div className="pb-1">
          <div className={`text-2xl font-semibold tabular ${hasPitch ? 'text-falsetto' : 'text-border-strong'}`} aria-hidden="true">
            {karaoke ?? '—'}
          </div>
          <div className="text-xs text-muted">カラオケ表記</div>
        </div>
      </div>
      {/* 視覚表示は aria-hidden にして、読み上げ用には静的な説明を置く(30fpsで更新される値を読み上げさせない) */}
      <p className="sr-only">
        {running
          ? hasPitch
            ? `現在の音は ${midiToNoteName(note)}(${karaoke ?? '範囲外'})です。`
            : '音程を検出していません。'
          : '測定は停止しています。'}
      </p>

      <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs text-muted">周波数</dt>
          <dd className="mt-1 text-lg font-semibold tabular sm:text-xl">
            {frame?.frequency != null ? frame.frequency.toFixed(1) : '—'}
            <span className="ml-0.5 text-xs font-normal text-muted">Hz</span>
          </dd>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs text-muted">ずれ</dt>
          <dd className="mt-1 text-lg font-semibold tabular sm:text-xl">
            {frame?.cents != null ? `${frame.cents > 0 ? '+' : frame.cents < 0 ? '−' : '±'}${Math.abs(Math.round(frame.cents))}` : '—'}
            <span className="ml-0.5 text-xs font-normal text-muted">cent</span>
          </dd>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <dt className="text-xs text-muted">信頼度</dt>
          <dd className="mt-1 text-lg font-semibold tabular sm:text-xl">
            {clarityPercent ?? '—'}
            <span className="ml-0.5 text-xs font-normal text-muted">%</span>
          </dd>
        </div>
      </dl>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <CentsMeter cents={frame?.cents ?? null} />
        <LevelMeter volumeDb={running && frame ? frame.volumeDb : null} threshold={volumeThreshold} />
      </div>
    </div>
  )
}
