import type { UserFacingError } from './audio/micErrors'

type AudioContextConstructor = typeof AudioContext

interface EnvironmentLike {
  isSecureContext?: boolean
  navigator?: { mediaDevices?: { getUserMedia?: unknown } }
  AudioContext?: AudioContextConstructor
  webkitAudioContext?: AudioContextConstructor
}

export function getAudioContextConstructor(env: EnvironmentLike = window): AudioContextConstructor | undefined {
  return env.AudioContext ?? env.webkitAudioContext
}

/**
 * マイク測定に必要な環境(HTTPS、getUserMedia、Web Audio API)を確認する。
 * 問題があれば原因と対処方法を返し、問題なければ null を返す。
 */
export function checkMicrophoneSupport(env: EnvironmentLike = window): UserFacingError | null {
  // localhost は secure context として扱われる。それ以外の http:// ではマイクを使えない。
  if (env.isSecureContext === false) {
    return {
      code: 'insecure-context',
      title: 'HTTPS接続でないため、マイクを使えません',
      cause: 'ブラウザは、安全でない接続(http://)のページからのマイク利用を禁止しています。',
      remedy: [
        'アドレスが https:// で始まるURLからアクセスしてください(GitHub Pages などは自動でHTTPSになります)。',
        '開発中は http://localhost で開くとマイクを利用できます。',
      ],
      fatal: true,
    }
  }
  if (typeof env.navigator?.mediaDevices?.getUserMedia !== 'function') {
    return {
      code: 'no-get-user-media',
      title: 'このブラウザはマイク入力に対応していません',
      cause: 'ブラウザが getUserMedia(マイク入力のAPI)に対応していないか、無効になっています。',
      remedy: [
        'Chrome・Edge・Firefox・Safari など、最新のブラウザでお試しください。',
        'アプリ内ブラウザ(SNSアプリなど)で開いている場合は、標準のブラウザで開き直してください。',
      ],
      fatal: true,
    }
  }
  if (!getAudioContextConstructor(env)) {
    return {
      code: 'no-web-audio',
      title: 'このブラウザは音声処理(Web Audio API)に対応していません',
      cause: 'ブラウザが Web Audio API に対応していないため、音程を解析できません。',
      remedy: ['Chrome・Edge・Firefox・Safari など、最新のブラウザでお試しください。'],
      fatal: true,
    }
  }
  return null
}

/** 試聴(OscillatorNode)に必要な Web Audio API があるか。 */
export function supportsToneOutput(env: EnvironmentLike = window): boolean {
  return getAudioContextConstructor(env) !== undefined
}
