import { useEffect, useRef, type ReactNode } from 'react'
import { hrefFor, type RoutePath } from '../lib/router'
import { useAppState } from '../state/AppStateContext'
import { Icon, type IconName } from './ui/Icon'
import { Notice } from './ui'

interface NavItem {
  path: RoutePath
  label: string
  short: string
  icon: IconName
}

const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'ホーム', short: 'ホーム', icon: 'home' },
  { path: '/realtime', label: 'リアルタイム音程', short: '音程', icon: 'live' },
  { path: '/measure', label: '声域測定', short: '測定', icon: 'measure' },
  { path: '/result', label: '測定結果', short: '結果', icon: 'result' },
  { path: '/artists', label: 'アーティスト比較', short: '比較', icon: 'artists' },
  { path: '/songs', label: '楽曲検索', short: '楽曲', icon: 'songs' },
  { path: '/history', label: '測定履歴', short: '履歴', icon: 'history' },
  { path: '/settings', label: '設定', short: '設定', icon: 'settings' },
]

function Brand() {
  return (
    <a href={hrefFor('/')} className="flex items-center gap-2.5 rounded-lg" aria-label="Voice Match ホームへ">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-surface-3">
        <svg width="22" height="22" viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeWidth="6">
          <path d="M14 36v-8" stroke="#4f8cff" />
          <path d="M24 44V20" stroke="#4f8cff" />
          <path d="M34 50V14" stroke="#a47bff" />
          <path d="M44 42V22" stroke="#a47bff" />
          <path d="M54 34v-4" stroke="#a47bff" opacity=".6" />
        </svg>
      </span>
      <span className="text-lg font-bold tracking-tight">Voice Match</span>
    </a>
  )
}

export function Layout({ current, children }: { current: RoutePath; children: ReactNode }) {
  const { storageAvailable, storageWriteFailed } = useAppState()
  const mainRef = useRef<HTMLElement>(null)

  // ページを切り替えたら、先頭に戻してメインコンテンツにフォーカスする(キーボード・スクリーンリーダー向け)
  useEffect(() => {
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [current])

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-chest focus:px-4 focus:py-2 focus:font-semibold focus:text-[#06101f]"
      >
        メインコンテンツへ移動
      </a>

      {/* PC: 左のサイドバー */}
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 border-r border-border bg-surface/60 p-4 lg:flex">
        <div className="px-1 pt-1">
          <Brand />
        </div>
        <nav aria-label="メインメニュー">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = item.path === current
              return (
                <li key={item.path}>
                  <a
                    href={hrefFor(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                      active ? 'bg-surface-3 text-text' : 'text-muted hover:bg-surface-2 hover:text-text'
                    }`}
                  >
                    <Icon name={item.icon} className={active ? 'text-chest' : ''} />
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
        <p className="mt-auto px-2 text-xs leading-relaxed text-muted">
          音声はこの端末のブラウザ内だけで処理され、外部に送信されません。
        </p>
      </aside>

      <div className="min-w-0 pb-24 lg:pb-10">
        {/* スマホ: 上のブランドバー */}
        <header className="sticky top-0 z-30 flex items-center border-b border-border bg-bg/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Brand />
        </header>

        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl px-4 py-5 outline-none sm:px-6 sm:py-8"
        >
          {(!storageAvailable || storageWriteFailed) && (
            <div className="mb-5">
              <Notice tone="warn" title={storageAvailable ? '測定結果を保存できませんでした' : 'この環境では測定結果をブラウザに保存できません'} role="status">
                {storageAvailable
                  ? 'ブラウザの保存容量が一杯の可能性があります。履歴をエクスポートしてから、不要な履歴を削除してください。'
                  : 'プライベートブラウズやサイトデータのブロックが原因の可能性があります。測定結果はこのタブを閉じると消えるので、必要なら「測定履歴」からJSONをエクスポートしてください。'}
              </Notice>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* スマホ: 下のタブバー(横にスクロールして全画面に移動できる) */}
      <nav
        aria-label="メインメニュー"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="scroll-thin flex overflow-x-auto px-1">
          {NAV_ITEMS.map((item) => {
            const active = item.path === current
            return (
              <li key={item.path} className="min-w-[4.5rem] flex-1">
                <a
                  href={hrefFor(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium ${
                    active ? 'text-chest' : 'text-muted'
                  }`}
                >
                  <Icon name={item.icon} size={22} />
                  {item.short}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
