import type { SignalStatus } from '../../lib/audio/diagnostics'
import { Notice } from '../ui'

/** 入力音量が小さい/騒音で音程が取れない場合に、原因と対処方法を表示する。 */
export function SignalHint({ signal, running }: { signal: SignalStatus | undefined; running: boolean }) {
  if (!running) return null
  if (signal === 'quiet') {
    return (
      <Notice tone="warn" title="声がほとんど検出されていません(入力音量が小さい可能性があります)" role="status">
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>マイクに少し近づいて、「あー」とはっきり声を出してください。</li>
          <li>OSのマイク入力音量が小さい場合は、入力レベルを上げてください。</li>
          <li>それでも反応しない場合は、設定画面の「検出を始める音量」を下げてください。</li>
        </ul>
      </Notice>
    )
  }
  if (signal === 'noisy') {
    return (
      <Notice tone="warn" title="周囲の騒音などで、音程をうまく検出できません" role="status">
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>エアコンや扇風機、テレビなどの音が入らない静かな場所に移動してください。</li>
          <li>息だけの声やささやき声では検出できません。声を出して、同じ高さで伸ばしてください。</li>
          <li>イヤホンマイクなど、口に近いマイクを使うと改善することがあります。</li>
        </ul>
      </Notice>
    )
  }
  return null
}
