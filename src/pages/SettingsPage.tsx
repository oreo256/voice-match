import { useId, useState } from 'react'
import { Button, Card, Notice, PageHeader, SectionTitle } from '../components/ui'
import { DEFAULT_MEASUREMENT_CONFIG, DEFAULT_TUNABLE, TUNABLE_LIMITS, type UserTunableConfig } from '../config/measurement'
import { hrefFor } from '../lib/router'
import { useAppState } from '../state/AppStateContext'

function SliderField({
  label,
  description,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string
  description: string
  value: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => void
}) {
  const id = useId()
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="text-lg font-bold tabular text-chest">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-2 w-full accent-chest"
        aria-valuetext={format(value)}
      />
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
    </div>
  )
}

export function SettingsPage() {
  const { settings, updateSettings, resetSettings, draft, resetDraft, history, storageAvailable } = useAppState()
  const [message, setMessage] = useState<string | null>(null)
  const { tunable } = settings

  const setTunable = (patch: Partial<UserTunableConfig>) => updateSettings({ tunable: { ...tunable, ...patch } })
  const isDefault =
    tunable.minVolumeDb === DEFAULT_TUNABLE.minVolumeDb &&
    tunable.minClarity === DEFAULT_TUNABLE.minClarity &&
    tunable.stableDurationMs === DEFAULT_TUNABLE.stableDurationMs

  return (
    <>
      <PageHeader title="設定" description="測定の感度や試聴の音量を調整できます。設定はこの端末のブラウザに保存されます。" />

      <div className="space-y-4">
        <Card aria-labelledby="tuning-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <SectionTitle id="tuning-title">測定の感度</SectionTitle>
            <Button size="sm" variant="ghost" icon="refresh" onClick={() => setTunable({ ...DEFAULT_TUNABLE })} disabled={isDefault}>
              初期値に戻す
            </Button>
          </div>
          <div className="divide-y divide-border">
            <SliderField
              label="検出を始める音量"
              description="この音量より小さい入力は無音として扱い、音程の検出を止めます。声が検出されにくいときは小さく(左へ)、周囲の雑音を拾うときは大きく(右へ)してください。"
              value={tunable.minVolumeDb}
              min={TUNABLE_LIMITS.minVolumeDb.min}
              max={TUNABLE_LIMITS.minVolumeDb.max}
              step={TUNABLE_LIMITS.minVolumeDb.step}
              format={(value) => `${value} dB`}
              onChange={(value) => setTunable({ minVolumeDb: value })}
            />
            <SliderField
              label="音程の信頼度のしきい値"
              description="ピッチ検出の信頼度がこの値以上の音だけを採用します。高いほど誤検出が減りますが、かすれた声は検出されにくくなります。"
              value={tunable.minClarity}
              min={TUNABLE_LIMITS.minClarity.min}
              max={TUNABLE_LIMITS.minClarity.max}
              step={TUNABLE_LIMITS.minClarity.step}
              format={(value) => `${Math.round(value * 100)}%`}
              onChange={(value) => setTunable({ minClarity: value })}
            />
            <SliderField
              label="測定結果に採用するまでの安定時間"
              description="同じ高さをこの時間以上キープした音だけを、最低音・最高音として採用します。長いほど瞬間的なノイズに強くなります。"
              value={tunable.stableDurationMs}
              min={TUNABLE_LIMITS.stableDurationMs.min}
              max={TUNABLE_LIMITS.stableDurationMs.max}
              step={TUNABLE_LIMITS.stableDurationMs.step}
              format={(value) => `${(value / 1000).toFixed(2)} 秒`}
              onChange={(value) => setTunable({ stableDurationMs: value })}
            />
          </div>
          <p className="mt-4 text-sm text-muted">
            設定を変えたら、
            <a href={hrefFor('/realtime')} className="mx-1 underline underline-offset-2">
              リアルタイム音程
            </a>
            でマイクの反応を確かめられます。
          </p>
        </Card>

        <Card aria-labelledby="tone-title">
          <SectionTitle id="tone-title">試聴音量</SectionTitle>
          <SliderField
            label="ピアノ鍵盤をクリックしたときの音量"
            description="音量は控えめに設定しています。イヤホンやヘッドホンで聴くときは、特に小さめにしてください。"
            value={settings.toneVolume}
            min={0}
            max={1}
            step={0.05}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => updateSettings({ toneVolume: value })}
          />
        </Card>

        <Card aria-labelledby="fixed-title">
          <SectionTitle id="fixed-title">固定の設定(コードで調整できます)</SectionTitle>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <dt className="text-muted">基準ピッチ</dt>
              <dd className="font-semibold tabular">A4 = 440 Hz</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <dt className="text-muted">検出する周波数帯</dt>
              <dd className="font-semibold tabular">
                {DEFAULT_MEASUREMENT_CONFIG.minFrequency}〜{DEFAULT_MEASUREMENT_CONFIG.maxFrequency} Hz
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <dt className="text-muted">安定判定の許容幅</dt>
              <dd className="font-semibold tabular">±{DEFAULT_MEASUREMENT_CONFIG.stableToleranceSemitones} 半音</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <dt className="text-muted">外れ値として除く割合の上限</dt>
              <dd className="font-semibold tabular">{Math.round((1 - DEFAULT_MEASUREMENT_CONFIG.stableMinInlierRatio) * 100)}%</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">これらの値は src/config/measurement.ts に集約されています。</p>
        </Card>

        <Card aria-labelledby="data-title">
          <SectionTitle id="data-title">データの管理</SectionTitle>
          <ul className="space-y-3 text-sm">
            <li className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-muted">
                現在の測定途中の結果({Object.keys(draft.result).length}項目)
              </span>
              <Button
                size="sm"
                variant="danger"
                icon="trash"
                disabled={Object.keys(draft.result).length === 0}
                onClick={() => {
                  resetDraft()
                  setMessage('現在の測定結果を消去しました。')
                }}
              >
                消去する
              </Button>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-muted">保存済みの履歴({history.length}件)</span>
              <a
                href={hrefFor('/history')}
                className="inline-flex min-h-9 items-center rounded-xl border border-border-strong bg-surface-2 px-3 text-sm font-semibold hover:bg-surface-3"
              >
                測定履歴で管理する
              </a>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-muted">すべての設定を初期値に戻す</span>
              <Button
                size="sm"
                icon="refresh"
                onClick={() => {
                  resetSettings()
                  setMessage('設定を初期値に戻しました。')
                }}
              >
                初期値に戻す
              </Button>
            </li>
          </ul>
          {message && (
            <div className="mt-3">
              <Notice tone="success" role="status">
                {message}
              </Notice>
            </div>
          )}
        </Card>

        <Card aria-labelledby="privacy-title">
          <SectionTitle id="privacy-title">プライバシーについて</SectionTitle>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text/90">
            <li>マイクの音声は、このブラウザの中で音程の解析にだけ使い、録音・保存・送信は一切しません。</li>
            <li>測定結果と設定は、この端末のブラウザ(localStorage)にだけ保存されます。アカウント登録は不要です。</li>
            <li>測定を終えるか、画面を離れると、マイクは自動的に停止します。</li>
            <li>
              {storageAvailable
                ? 'ブラウザのサイトデータを消去すると、保存した結果も消えます。'
                : 'この環境ではlocalStorageを使えないため、結果はタブを閉じると消えます。'}
            </li>
          </ul>
        </Card>
      </div>
    </>
  )
}
