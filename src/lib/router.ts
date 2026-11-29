/**
 * 依存を増やさないための最小の Hash ルーター。
 * `https://example.com/repo/#/measure` のように # 以降でページを切り替えるので、
 * GitHub Pages のような静的ホスティングでも、リロードや直接アクセスで 404 にならない。
 */
import { useCallback, useEffect, useState } from 'react'

export type RoutePath =
  | '/'
  | '/realtime'
  | '/measure'
  | '/result'
  | '/artists'
  | '/songs'
  | '/history'
  | '/settings'

export interface ParsedRoute {
  /** 先頭のセグメントから決まるページ(例: "/result/abc" → "/result") */
  path: RoutePath
  /** 2番目以降のセグメント(例: "/result/abc" → ["abc"]) */
  params: string[]
  /** 知らないパスだった場合 true(ホームを表示する) */
  notFound: boolean
}

const KNOWN: readonly RoutePath[] = ['/', '/realtime', '/measure', '/result', '/artists', '/songs', '/history', '/settings']

export function parseHash(hash: string): ParsedRoute {
  const raw = hash.replace(/^#/, '').split('?')[0]
  const segments = raw.split('/').filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment)
    } catch {
      return segment
    }
  })
  if (segments.length === 0) return { path: '/', params: [], notFound: false }
  const path = `/${segments[0]}` as RoutePath
  if (!KNOWN.includes(path)) return { path: '/', params: [], notFound: true }
  return { path, params: segments.slice(1), notFound: false }
}

export function hrefFor(path: RoutePath, ...params: string[]): string {
  const suffix = params.map((param) => `/${encodeURIComponent(param)}`).join('')
  return `#${path === '/' ? '/' : path}${suffix}`
}

export function useRoute(): ParsedRoute & { navigate: (path: RoutePath, ...params: string[]) => void } {
  const [route, setRoute] = useState(() => parseHash(window.location.hash))

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const navigate = useCallback((path: RoutePath, ...params: string[]) => {
    window.location.hash = hrefFor(path, ...params)
  }, [])

  return { ...route, navigate }
}
