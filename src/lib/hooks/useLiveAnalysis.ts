import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { resolveMeasurementConfig, type MeasurementConfig } from '../../config/measurement'
import { DEVICE_DISCONNECTED_ERROR, describeMicError, type UserFacingError } from '../audio/micErrors'
import { startMicrophone, type MicrophoneSession } from '../audio/microphone'
import { PitchPipeline, type FrameResult } from '../audio/pitchPipeline'
import { downsampleWaveform } from '../audio/waveform'
import { checkMicrophoneSupport } from '../env'
import type { UserTunableConfig } from '../../config/measurement'

export type MicStatus = 'idle' | 'starting' | 'running' | 'error'

export interface HistoryPoint {
  /** ミリ秒 */
  t: number
  /** 小数のMIDIノート番号。ピッチが取れていない区間は null */
  midi: number | null
}

export interface LiveAnalysis {
  status: MicStatus
  error: UserFacingError | null
  start: () => Promise<void>
  stop: () => Promise<void>
  /** 最新フレーム(約30fpsで更新) */
  frame: FrameResult | null
  /** 表示用に間引いた波形 */
  waveform: Float32Array | null
  /** 直近の音程の推移 */
  history: HistoryPoint[]
}

interface Options {
  tunable: UserTunableConfig
  /** 解析した全フレームで呼ばれる(表示のための間引きはされない) */
  onFrame?: (frame: FrameResult) => void
  /** 表示に残す音程推移の長さ(ms) */
  historyMs?: number
  waveformPoints?: number
}

const UI_UPDATE_INTERVAL_MS = 33

/**
 * マイク入力 → ピッチ解析 → 画面表示用の状態、をまとめたフック。
 * - 画面を離れる/停止したときは、必ずマイクのトラックを止めて AudioContext を閉じる。
 * - 解析は全フレームで行い、再描画は約30fpsに間引く。
 */
export function useLiveAnalysis({ tunable, onFrame, historyMs = 10000, waveformPoints = 256 }: Options): LiveAnalysis {
  const [status, setStatus] = useState<MicStatus>('idle')
  const [error, setError] = useState<UserFacingError | null>(null)
  const [frame, setFrame] = useState<FrameResult | null>(null)
  const [waveform, setWaveform] = useState<Float32Array | null>(null)
  const [history, setHistory] = useState<HistoryPoint[]>([])

  const config: MeasurementConfig = useMemo(
    () => resolveMeasurementConfig(tunable),
    [tunable],
  )

  const sessionRef = useRef<MicrophoneSession | null>(null)
  const pipelineRef = useRef<PitchPipeline | null>(null)
  const historyRef = useRef<HistoryPoint[]>([])
  const lastUiUpdate = useRef(0)
  const onFrameRef = useRef(onFrame)
  const startingRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    onFrameRef.current = onFrame
  }, [onFrame])

  const release = useCallback(async () => {
    const session = sessionRef.current
    sessionRef.current = null
    if (session) await session.stop()
  }, [])

  const stop = useCallback(async () => {
    await release()
    if (!mountedRef.current) return
    setStatus((current) => (current === 'error' ? current : 'idle'))
  }, [release])

  const start = useCallback(async () => {
    if (startingRef.current || sessionRef.current) return
    startingRef.current = true
    setError(null)

    const unsupported = checkMicrophoneSupport()
    if (unsupported) {
      setError(unsupported)
      setStatus('error')
      startingRef.current = false
      return
    }

    setStatus('starting')
    try {
      const pipeline = new PitchPipeline(config)
      pipelineRef.current = pipeline
      historyRef.current = []
      lastUiUpdate.current = 0
      setHistory([])
      setFrame(null)

      const session = await startMicrophone({
        fftSize: config.fftSize,
        onFrame: (samples, sampleRate, timeMs) => {
          const result = pipeline.process(samples, sampleRate, timeMs)
          onFrameRef.current?.(result)

          const points = historyRef.current
          points.push({ t: timeMs, midi: result.displayMidi })
          const cutoff = timeMs - historyMs
          while (points.length > 0 && points[0].t < cutoff) points.shift()

          if (timeMs - lastUiUpdate.current >= UI_UPDATE_INTERVAL_MS) {
            lastUiUpdate.current = timeMs
            setFrame(result)
            setWaveform(downsampleWaveform(samples, waveformPoints))
            setHistory(points.slice())
          }
        },
        onEnded: () => {
          void release().then(() => {
            if (!mountedRef.current) return
            setError(DEVICE_DISCONNECTED_ERROR)
            setStatus('error')
          })
        },
      })

      if (!mountedRef.current) {
        // 起動待ちの間に画面が閉じられた場合は、すぐに解放する
        await session.stop()
        return
      }
      sessionRef.current = session
      setStatus('running')
    } catch (cause) {
      setError(describeMicError(cause))
      setStatus('error')
    } finally {
      startingRef.current = false
    }
  }, [config, historyMs, release, waveformPoints])

  // 画面を離れたら必ずマイクを解放する
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      void release()
    }
  }, [release])

  return { status, error, start, stop, frame, waveform, history }
}
