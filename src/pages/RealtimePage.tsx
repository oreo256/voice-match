import { useMemo } from 'react'
import { PitchReadout } from '../components/audio/LiveMeters'
import { SignalHint } from '../components/audio/SignalHint'
import { PitchHistoryChart } from '../components/charts/PitchHistoryChart'
import { WaveformChart } from '../components/charts/WaveformChart'
import { Button, Card, ErrorNotice, Notice, PageHeader, SectionTitle } from '../components/ui'
import { useLiveAnalysis } from '../lib/hooks/useLiveAnalysis'
import { checkMicrophoneSupport } from '../lib/env'
import { useAppState } from '../state/AppStateContext'

export function RealtimePage() {
  const { settings } = useAppState()
  const live = useLiveAnalysis({ tunable: settings.tunable })
  const unsupported = useMemo(() => checkMicrophoneSupport(), [])

  const running = live.status === 'running'
  const starting = live.status === 'starting'
  const error = unsupported ?? live.error

  return (
    <>
      <PageHeader
        title="リアルタイム音程"
        description="マイクに向かって声を出すと、いまの音の高さを表示します(A4 = 440Hz 基準)。音声はこの端末の中だけで処理されます。"
        actions={
          running ? (
            <Button variant="secondary" icon="stop" onClick={() => void live.stop()}>
              停止する
            </Button>
          ) : (
            <Button variant="primary" icon="mic" onClick={() => void live.start()} disabled={starting || !!unsupported}>
              {starting ? 'マイクを準備中…' : 'マイクを開始'}
            </Button>
          )
        }
      />

      <div className="space-y-4">
        {error && <ErrorNotice error={error} />}

        {!error && live.status === 'idle' && (
          <Notice tone="info" title="「マイクを開始」を押してください">
            初回はブラウザからマイクの使用許可を求められます。「許可」を選ぶと音程の表示が始まります。
          </Notice>
        )}

        <SignalHint signal={live.frame?.signal} running={running} />

        <Card aria-labelledby="readout-title">
          <SectionTitle id="readout-title">いまの音</SectionTitle>
          <PitchReadout
            frame={live.frame}
            running={running}
            volumeThreshold={settings.tunable.minVolumeDb}
          />
        </Card>

        <Card aria-labelledby="history-title">
          <SectionTitle id="history-title">音程の推移(直近10秒)</SectionTitle>
          <PitchHistoryChart history={live.history} />
          <p className="mt-2 text-xs text-muted">
            縦軸は音の高さ(左: 音名、右: カラオケ表記)。信頼度が低い区間や無音の区間では線が途切れます。
          </p>
        </Card>

        <Card aria-labelledby="wave-title">
          <SectionTitle id="wave-title">音声波形</SectionTitle>
          <WaveformChart samples={live.waveform} />
        </Card>
      </div>
    </>
  )
}
