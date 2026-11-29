/** ユーザーに見せるエラー。原因と対処方法をセットで持つ。 */
export interface UserFacingError {
  code: string
  title: string
  cause: string
  remedy: string[]
  /** 再試行しても直らない(ブラウザやHTTPSの問題)場合 true */
  fatal?: boolean
}

function errorName(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    return String((error as { name: unknown }).name)
  }
  return ''
}

/** getUserMedia などが投げた例外を、分かりやすい日本語のエラーに変換する。 */
export function describeMicError(error: unknown): UserFacingError {
  switch (errorName(error)) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        code: 'permission-denied',
        title: 'マイクの使用が許可されていません',
        cause: 'ブラウザまたはOSの設定で、このサイトからのマイク利用がブロックされています。',
        remedy: [
          'アドレスバー左の鍵(またはカメラ/マイク)アイコンから、マイクを「許可」に変更してページを再読み込みしてください。',
          'iPhone/Androidでは、端末の設定アプリでブラウザのマイク利用が許可されているか確認してください。',
          '許可ダイアログが出ない場合は、ブラウザのサイト設定からこのサイトの権限をリセットしてください。',
        ],
      }
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        code: 'no-microphone',
        title: 'マイクが見つかりません',
        cause: 'マイクが接続されていないか、ブラウザから認識されていません。',
        remedy: [
          'マイクやイヤホンマイクが正しく接続されているか確認してください。',
          'OSのサウンド設定で、入力デバイスにマイクが表示されているか確認してください。',
          '接続し直した後は、ページを再読み込みしてもう一度お試しください。',
        ],
      }
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        code: 'microphone-busy',
        title: 'マイクを開始できません',
        cause: '他のアプリやタブがマイクを使用中か、マイクが一時的に利用できない状態です。',
        remedy: [
          'ビデオ会議や録音アプリなど、マイクを使っている他のアプリ・タブを閉じてください。',
          'マイクを接続し直すか、ブラウザを再起動してからお試しください。',
        ],
      }
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return {
        code: 'constraint',
        title: 'このマイクの設定に対応できません',
        cause: '選択されているマイクが、必要な入力条件を満たしていません。',
        remedy: ['別のマイク(内蔵マイクなど)に切り替えてお試しください。'],
      }
    case 'NotSupportedError':
      return {
        code: 'not-supported',
        title: 'この環境ではマイクを利用できません',
        cause: 'ブラウザが、このページからのマイク入力を受け付けませんでした(安全でない接続や、アプリ内ブラウザなどで起こります)。',
        remedy: [
          'アドレスが https:// で始まっているか確認してください。',
          'SNSアプリなどのアプリ内ブラウザで開いている場合は、Chrome・Safari などの標準ブラウザで開き直してください。',
          '別のブラウザでもお試しください。',
        ],
      }
    case 'AbortError':
      return {
        code: 'aborted',
        title: 'マイクの起動が中断されました',
        cause: 'マイクの起動処理が途中で中断されました。',
        remedy: ['もう一度「開始」を押してください。繰り返す場合はブラウザを再起動してください。'],
      }
    default:
      return {
        code: 'unknown',
        title: 'マイクを開始できませんでした',
        cause: '原因を特定できないエラーが発生しました。',
        remedy: [
          'ページを再読み込みして、もう一度お試しください。',
          '改善しない場合は、別のブラウザ(Chrome / Safari / Edge など)でお試しください。',
        ],
      }
  }
}

export const DEVICE_DISCONNECTED_ERROR: UserFacingError = {
  code: 'device-disconnected',
  title: 'マイクが切断されました',
  cause: '測定中にマイクからの入力が止まりました。マイクが外れたか、他のアプリに奪われた可能性があります。',
  remedy: ['マイクの接続を確認してから、もう一度「開始」を押してください。'],
}
