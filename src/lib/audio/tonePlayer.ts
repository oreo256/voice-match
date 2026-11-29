import { TONE_CONFIG } from '../../config/measurement'
import { getAudioContextConstructor } from '../env'
import { midiToFrequency } from '../music/notes'

/**
 * ピアノ鍵盤の試聴用に、OscillatorNode でサイン波を鳴らす。
 * クリックノイズを避けるため、GainNode でアタック/リリースの短いエンベロープをかける。
 */
export class TonePlayer {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private volume: number = TONE_CONFIG.defaultVolume
  private active: { oscillator: OscillatorNode; gain: GainNode } | null = null

  /** 音量(0〜1)。実際のゲインは最大でも TONE_CONFIG.maxGain に抑える。 */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume))
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume * TONE_CONFIG.maxGain, this.context.currentTime, 0.02)
    }
  }

  /** ユーザー操作(クリックなど)の中で呼ぶこと。AudioContext はここで初めて作る。 */
  async play(midi: number): Promise<void> {
    const context = await this.ensureContext()
    if (!context || !this.master) return

    this.stopActive(context)

    const now = context.currentTime
    const attack = TONE_CONFIG.attackMs / 1000
    const release = TONE_CONFIG.releaseMs / 1000
    const duration = TONE_CONFIG.durationMs / 1000

    const oscillator = context.createOscillator()
    oscillator.type = 'sine'
    oscillator.frequency.value = midiToFrequency(midi)

    const gain = context.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(1, now + attack)
    gain.gain.setValueAtTime(1, now + duration - release)
    gain.gain.linearRampToValueAtTime(0, now + duration)

    oscillator.connect(gain)
    gain.connect(this.master)
    oscillator.start(now)
    oscillator.stop(now + duration + 0.02)
    oscillator.onended = () => {
      oscillator.disconnect()
      gain.disconnect()
      if (this.active?.oscillator === oscillator) this.active = null
    }
    this.active = { oscillator, gain }
  }

  /** AudioContext を閉じて解放する。 */
  async dispose(): Promise<void> {
    const context = this.context
    this.context = null
    this.master = null
    this.active = null
    if (context && context.state !== 'closed') await context.close().catch(() => undefined)
  }

  private async ensureContext(): Promise<AudioContext | null> {
    if (!this.context) {
      const AudioContextClass = getAudioContextConstructor()
      if (!AudioContextClass) return null
      this.context = new AudioContextClass()
      this.master = this.context.createGain()
      this.master.gain.value = this.volume * TONE_CONFIG.maxGain
      this.master.connect(this.context.destination)
    }
    if (this.context.state === 'suspended') await this.context.resume()
    return this.context
  }

  /** 前の音が鳴っていたら素早くフェードアウトして止める(音が重ならないようにする)。 */
  private stopActive(context: AudioContext): void {
    if (!this.active) return
    const { oscillator, gain } = this.active
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.03)
    try {
      oscillator.stop(now + 0.04)
    } catch {
      // すでに停止済み
    }
    this.active = null
  }
}
