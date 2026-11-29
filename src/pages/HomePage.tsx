import { ErrorNotice, Notice, Badge } from '../components/ui'
import { Icon, type IconName } from '../components/ui/Icon'
import { checkMicrophoneSupport } from '../lib/env'
import { formatDateTime, formatNote } from '../lib/format'
import { hrefFor, type RoutePath } from '../lib/router'
import { latestStepTime } from '../lib/storage/records'
import { useAppState } from '../state/AppStateContext'

const FEATURES: ReadonlyArray<{ path: RoutePath; title: string; text: string; icon: IconName }> = [
  { path: '/realtime', title: 'リアルタイム音程', text: '声の高さを音名・Hz・centでその場で確認。音程の推移と波形も表示します。', icon: 'live' },
  { path: '/measure', title: '声域測定', text: '地声の最低音・最高音、裏声の最高音などを、項目ごとに測定します。', icon: 'measure' },
  { path: '/result', title: '測定結果', text: '音域幅と、色分けされたピアノ鍵盤で結果を確認。鍵盤をクリックすると試聴できます。', icon: 'result' },
  { path: '/artists', title: 'アーティスト比較', text: '米津玄師・井口理・Fukase・山口一郎・星野源の楽曲上の音域と比べます。', icon: 'artists' },
  { path: '/songs', title: '楽曲検索', text: '原キーで歌えるか、キーを何個変えれば収まるかを、音域から診断します。', icon: 'songs' },
  { path: '/history', title: '測定履歴', text: '音域の推移を記録。JSONでのエクスポート・インポートにも対応します。', icon: 'history' },
]

export function HomePage({ notFound }: { notFound: boolean }) {
  const { draft, history } = useAppState()
  const support = checkMicrophoneSupport()
  const measured = Object.keys(draft.result).length
  const latest = history[0]

  return (
    <div className="space-y-8">
      {notFound && (
        <Notice tone="warn" title="お探しのページは見つかりませんでした">
          ホームに移動しました。メニューから目的のページを選んでください。
        </Notice>
      )}

      <section className="rounded-3xl border border-border bg-surface-2 p-6 sm:p-10" aria-labelledby="hero-title">
        <Badge tone="chest">完全無料・登録不要・音声は外部に送信しません</Badge>
        <h1 id="hero-title" className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
          声域を測って、
          <br className="sm:hidden" />
          好きなボーカリストと比べよう。
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          マイクに向かって声を出すだけで、あなたの最低音・最高音を測定。地声と裏声の音域を、ピアノ鍵盤とグラフで確認できます。
          日本の男性ボーカリストの楽曲上の音域や、カラオケのキー変更の目安とも比べられます。
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={hrefFor('/measure')}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-chest px-6 text-base font-semibold text-[#06101f] hover:brightness-110"
          >
            <Icon name="mic" />
            声域測定を始める
          </a>
          <a
            href={hrefFor('/realtime')}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-border-strong bg-surface-2 px-6 text-base font-semibold hover:bg-surface-3"
          >
            <Icon name="live" />
            リアルタイム音程を見る
          </a>
        </div>
      </section>

      {support && <ErrorNotice error={support} />}

      {(measured > 0 || latest) && (
        <section aria-labelledby="latest-title" className="rounded-2xl border border-border bg-surface p-5">
          <h2 id="latest-title" className="text-base font-semibold">
            {measured > 0 ? '測定中の結果' : '前回の測定結果'}
          </h2>
          {(() => {
            const result = measured > 0 ? draft.result : latest.result
            const at = measured > 0 ? latestStepTime(draft.stepTimes, '') : latest.measuredAt
            return (
              <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-3">
                <div>
                  <p className="text-xs text-muted">最低音</p>
                  <p className="text-2xl font-bold tabular text-chest">{result.lowest !== undefined ? formatNote(result.lowest) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted">地声の最高音</p>
                  <p className="text-2xl font-bold tabular text-chest">{result.chestHighest !== undefined ? formatNote(result.chestHighest) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted">裏声の最高音</p>
                  <p className="text-2xl font-bold tabular text-falsetto">{result.falsettoHighest !== undefined ? formatNote(result.falsettoHighest) : '—'}</p>
                </div>
                {at && <p className="text-sm text-muted">{formatDateTime(at)}</p>}
                <a href={hrefFor('/result')} className="ml-auto text-sm font-semibold text-chest underline underline-offset-2">
                  結果を見る
                </a>
              </div>
            )
          })()}
        </section>
      )}

      <section aria-labelledby="features-title">
        <h2 id="features-title" className="mb-3 text-lg font-semibold">
          できること
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.path}>
              <a
                href={hrefFor(feature.path)}
                className="group flex h-full flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition hover:border-border-strong hover:bg-surface-2"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface-3 text-chest">
                    <Icon name={feature.icon} />
                  </span>
                  {feature.title}
                </span>
                <span className="text-sm leading-relaxed text-muted">{feature.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="howto-title" className="rounded-2xl border border-border bg-surface p-5">
        <h2 id="howto-title" className="mb-3 text-lg font-semibold">
          使い方
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            ['1', '静かな場所で測定', 'マイクの使用を許可して、「声域測定」で項目を選び、「あー」と声を出します。同じ高さを約0.5秒キープすると記録されます。'],
            ['2', '結果を確認・保存', '色分けされた鍵盤で音域を確認。気になる項目は、個別に測定し直せます。「履歴に保存」で記録できます。'],
            ['3', '比べる・探す', 'アーティストの楽曲上の音域と比べたり、曲ごとに原キーで歌えるか・キーを何個変えるかを調べます。'],
          ].map(([number, title, text]) => (
            <li key={number} className="flex gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-chest/20 text-sm font-bold text-chest">{number}</span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Notice tone="info" title="無理のない範囲で測定してください">
        高い音や低い音を無理に出す必要はありません。喉に違和感があるときは中止して休んでください。アーティストの数値は公開情報から集めた参考値で、本人の実際の発声限界ではありません。
      </Notice>
    </div>
  )
}
