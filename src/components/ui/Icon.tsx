import type { SVGProps } from 'react'

export type IconName =
  | 'home'
  | 'live'
  | 'measure'
  | 'result'
  | 'artists'
  | 'songs'
  | 'history'
  | 'settings'
  | 'mic'
  | 'stop'
  | 'alert'
  | 'info'
  | 'check'
  | 'play'
  | 'download'
  | 'upload'
  | 'trash'
  | 'refresh'

const PATHS: Record<IconName, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h5v-5.5h3v5.5h5V10',
  live: 'M3 12h3l2.5-6 4 12 3-9 1.5 3H21',
  measure: 'M5 19V9m4 10V5m4 14v-8m4 8V7',
  result: 'M4 20V10l5-4 4 3 7-5v16H4Z',
  artists: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c0-3.5 3.1-6 7-6s7 2.5 7 6',
  songs: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4.5v4h4M12 7.5V12l3 2',
  settings: 'M4 7h9m4 0h3M13 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM4 17h3m4 0h9M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0M12 18v3',
  stop: 'M7 7h10v10H7z',
  alert: 'M12 4 2.5 20h19L12 4Zm0 6v4.500M12 17.500v.1',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9v.1',
  check: 'm5 12.5 4.5 4.500L19 7.5',
  play: 'M8 5.500v13l11-6.5-11-6.500Z',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M5 19h14',
  upload: 'M12 16V5m0 0 4 4m-4-4-4 4M5 19h14',
  trash: 'M5 7h14M10 7V4.500h4V7m-7 0 1 12.500h8L17 7M10 11v5m4-5v5',
  refresh: 'M20 12a8 8 0 1 1-2.5-5.800M20 4v4.500h-4.5',
}

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

/** 装飾用のアイコン。意味は隣のテキストで伝えるので、読み上げからは除外する。 */
export function Icon({ name, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
