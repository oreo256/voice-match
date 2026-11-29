import { getAudioContextConstructor } from '../env'

export interface MicrophoneOptions {
  fftSize: number
  /** 最短の解析間隔(ms)。表示のリフレッシュレートが高くても、解析はこの間隔以上あける。 */
  minFrameIntervalMs?: number
  onFrame: (samples: Float32Array, sampleRate: number, timeMs: number) => void
  /** マイクが外れるなどして入力が止まったときに呼ばれる */
  onEnded?: () => void
}

export interface MicrophoneSession {
  sampleRate: number
  /** MediaStreamTrack を停止し、AudioContext を閉じて、リソースをすべて解放する。 */
  stop: () => Promise<void>
}

/**
 * マイク入力を開始し、波形を一定間隔で onFrame に渡す。
 * 音声はブラウザ内で処理するだけで、どこにも送信・保存しない。
 *
 * ピッチ測定では声そのものの波形が必要なので、エコーキャンセル・ノイズ抑制・自動音量調整は切る
 * (これらが有効だと、声の成分が削られたり音量が揺れたりして測定がぶれる)。
 */
export async function startMicrophone(options: MicrophoneOptions): Promise<MicrophoneSession> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
    video: false,
  })

  const AudioContextClass = getAudioContextConstructor()
  if (!AudioContextClass) {
    stream.getTracks().forEach((track) => track.stop())
    throw new DOMException('Web Audio API is not supported', 'NotSupportedError')
  }

  let context: AudioContext | null = null
  try {
    context = new AudioContextClass()
    // 一部のブラウザでは生成直後に suspended になっているため、明示的に再開する
    if (context.state === 'suspended') await context.resume()

    const source = context.createMediaStreamSource(stream)
    const analyser = context.createAnalyser()
    analyser.fftSize = options.fftSize
    analyser.smoothingTimeConstant = 0
    // 出力(スピーカー)には繋がない。繋ぐとハウリングする。
    source.connect(analyser)

    const buffer = new Float32Array(analyser.fftSize)
    const minInterval = options.minFrameIntervalMs ?? 15
    const ctx = context
    let rafId = 0
    let lastFrameAt = -Infinity
    let stopped = false

    const loop = (now: number) => {
      if (stopped) return
      if (now - lastFrameAt >= minInterval) {
        lastFrameAt = now
        analyser.getFloatTimeDomainData(buffer)
        options.onFrame(buffer, ctx.sampleRate, now)
      }
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)

    const handleEnded = () => {
      if (!stopped) options.onEnded?.()
    }
    const tracks = stream.getAudioTracks()
    tracks.forEach((track) => track.addEventListener('ended', handleEnded))

    const sampleRate = ctx.sampleRate
    return {
      sampleRate,
      stop: async () => {
        if (stopped) return
        stopped = true
        cancelAnimationFrame(rafId)
        tracks.forEach((track) => track.removeEventListener('ended', handleEnded))
        stream.getTracks().forEach((track) => track.stop())
        source.disconnect()
        analyser.disconnect()
        if (ctx.state !== 'closed') await ctx.close()
      },
    }
  } catch (error) {
    // 失敗した場合もマイクを掴んだままにしない
    stream.getTracks().forEach((track) => track.stop())
    if (context && context.state !== 'closed') await context.close().catch(() => undefined)
    throw error
  }
}
