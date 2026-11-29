import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { midiToKaraokeLabel } from '../../lib/music/karaoke'
import { isBlackKey, midiToNoteName, pitchClassOf } from '../../lib/music/notes'
import type { NoteRange } from '../../lib/music/range'
import { COLORS } from '../../lib/theme'

export interface KeyboardRanges {
  /** 地声音域(青)。最低音〜地声最高音 */
  chest?: NoteRange | null
  /** 地声最高音を超える裏声域(紫) */
  falsetto?: NoteRange | null
  /** 無理なく歌える音域(緑) */
  comfort?: NoteRange | null
}

export interface KeyboardMarker {
  midi: number
  label: string
  color: string
}

interface Props {
  ranges: KeyboardRanges
  markers?: KeyboardMarker[]
  /** 表示する範囲(白鍵が端になるよう自動で調整する) */
  from?: number
  to?: number
  onPlay?: (midi: number) => void
  /** 白鍵1本の幅(px)の下限。これより狭くならず、はみ出す分は横スクロールする */
  minKeyWidth?: number
}

const WHITE_HEIGHT = 132
const BLACK_HEIGHT = 82
const BLACK_WIDTH_RATIO = 0.6
const MARKER_LANE = 46

function inRange(midi: number, range: NoteRange | null | undefined): boolean {
  return !!range && midi >= range.low && midi <= range.high
}

/** 白鍵の左端が `from` 以下、右端が `to` 以上になるよう広げる。 */
function alignToWhiteKeys(from: number, to: number): { first: number; last: number } {
  let first = from
  while (isBlackKey(first)) first--
  let last = to
  while (isBlackKey(last)) last++
  return { first, last }
}

function describeKey(midi: number, ranges: KeyboardRanges): string {
  const parts: string[] = []
  if (inRange(midi, ranges.chest)) parts.push('地声音域')
  if (inRange(midi, ranges.falsetto)) parts.push('裏声域')
  if (inRange(midi, ranges.comfort)) parts.push('無理なく歌える音域')
  return parts.length > 0 ? `(${parts.join('・')})` : ''
}

export function PianoKeyboard({ ranges, markers = [], from = 36, to = 84, onPlay, minKeyWidth = 22 }: Props) {
  const { first, last } = useMemo(() => alignToWhiteKeys(from, to), [from, to])
  const scrollRef = useRef<HTMLDivElement>(null)
  const [pressed, setPressed] = useState<number | null>(null)
  const [focusMidi, setFocusMidi] = useState<number>(() => ranges.chest?.low ?? 60)

  const whiteKeys = useMemo(() => {
    const keys: number[] = []
    for (let midi = first; midi <= last; midi++) if (!isBlackKey(midi)) keys.push(midi)
    return keys
  }, [first, last])

  const whiteIndex = useMemo(() => new Map(whiteKeys.map((midi, index) => [midi, index])), [whiteKeys])
  const keyWidth = 100 / whiteKeys.length // 白鍵1本の幅(全体を100とした割合)
  const totalWidth = whiteKeys.length * minKeyWidth
  const keyHeight = WHITE_HEIGHT

  // 測定した音域が見える位置まで、最初に横スクロールしておく
  const anchor = ranges.chest?.low ?? ranges.comfort?.low ?? null
  useEffect(() => {
    const element = scrollRef.current
    if (!element || anchor === null) return
    let target = anchor
    while (isBlackKey(target)) target--
    const index = whiteIndex.get(target)
    if (index === undefined) return
    const x = (index / whiteKeys.length) * element.scrollWidth
    element.scrollLeft = Math.max(0, x - 40)
  }, [anchor, whiteIndex, whiteKeys.length])

  useEffect(() => {
    if (pressed === null) return
    const timer = window.setTimeout(() => setPressed(null), 500)
    return () => window.clearTimeout(timer)
  }, [pressed])

  const play = (midi: number) => {
    setPressed(midi)
    onPlay?.(midi)
  }

  const handleKeyDown = (event: KeyboardEvent<SVGGElement>, midi: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      play(midi)
      return
    }
    let next: number | null = null
    if (event.key === 'ArrowRight') next = midi + 1
    else if (event.key === 'ArrowLeft') next = midi - 1
    else if (event.key === 'Home') next = first
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    const clamped = Math.min(last, Math.max(first, next))
    setFocusMidi(clamped)
    const target = scrollRef.current?.querySelector<SVGGElement>(`[data-midi="${clamped}"]`)
    target?.focus()
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  const keyFill = (midi: number): string => {
    const black = isBlackKey(midi)
    if (inRange(midi, ranges.falsetto)) return black ? COLORS.falsettoDark : COLORS.falsetto
    if (inRange(midi, ranges.chest)) return black ? COLORS.chestDark : COLORS.chest
    return black ? '#1a2033' : '#e6eaf6'
  }

  const whiteRects = whiteKeys.map((midi) => {
    const index = whiteIndex.get(midi)!
    return { midi, x: index * keyWidth }
  })

  // 黒鍵は、左隣の白鍵の右端をまたぐ位置に置く
  const blackRects: Array<{ midi: number; x: number }> = []
  for (let midi = first; midi <= last; midi++) {
    if (!isBlackKey(midi)) continue
    const leftWhite = whiteIndex.get(midi - 1)
    if (leftWhite === undefined) continue
    const blackWidth = keyWidth * BLACK_WIDTH_RATIO
    blackRects.push({ midi, x: (leftWhite + 1) * keyWidth - blackWidth / 2 })
  }
  const blackWidth = keyWidth * BLACK_WIDTH_RATIO

  const renderKey = (midi: number, x: number, width: number, height: number, black: boolean) => {
    const isPressed = pressed === midi
    const comfort = inRange(midi, ranges.comfort)
    const label = `${midiToNoteName(midi)} ${midiToKaraokeLabel(midi) ?? ''} ${describeKey(midi, ranges)} を試聴`
    return (
      <g
        key={midi}
        role="button"
        tabIndex={midi === focusMidi ? 0 : -1}
        data-midi={midi}
        aria-label={label.replace(/\s+/g, ' ').trim()}
        className="group cursor-pointer outline-none"
        onClick={() => play(midi)}
        onFocus={() => setFocusMidi(midi)}
        onKeyDown={(event) => handleKeyDown(event, midi)}
      >
        <rect
          x={`${x}%`}
          y={MARKER_LANE}
          width={`${width}%`}
          height={height}
          rx={3}
          fill={keyFill(midi)}
          stroke={black ? '#05080f' : '#8d98b8'}
          strokeWidth={black ? 1 : 0.8}
          opacity={isPressed ? 0.7 : 1}
          className="group-focus-visible:stroke-white"
        />
        {comfort && (
          <rect
            x={`${x}%`}
            y={MARKER_LANE + height - (black ? 10 : 16)}
            width={`${width}%`}
            height={black ? 10 : 16}
            rx={2}
            fill={COLORS.comfort}
            pointerEvents="none"
          />
        )}
        {isPressed && (
          <rect x={`${x}%`} y={MARKER_LANE} width={`${width}%`} height={height} rx={3} fill="#ffffff" opacity={0.25} pointerEvents="none" />
        )}
      </g>
    )
  }

  return (
    <div ref={scrollRef} className="scroll-thin overflow-x-auto rounded-xl border border-border bg-surface pb-1">
      <svg
        width="100%"
        height={MARKER_LANE + keyHeight + 24}
        style={{ minWidth: totalWidth }}
        role="group"
        aria-label="ピアノ鍵盤。左右の矢印キーで音を選び、EnterまたはスペースキーかクリックでOscillatorによる試聴ができます。"
      >
        {/* 範囲の端の音を示すマーカー */}
        {markers.map((marker, index) => {
          // 黒鍵は、左隣の白鍵との境目に印を付ける
          const black = isBlackKey(marker.midi)
          const white = whiteIndex.get(black ? marker.midi - 1 : marker.midi)
          if (white === undefined) return null
          const cx = black ? (white + 1) * keyWidth : white * keyWidth + keyWidth / 2
          const row = index % 2 // 近い位置のラベルが重ならないよう、交互に段をずらす
          return (
            <g key={`${marker.label}-${marker.midi}`} pointerEvents="none">
              <line x1={`${cx}%`} x2={`${cx}%`} y1={14 + row * 14} y2={MARKER_LANE} stroke={marker.color} strokeWidth={1.5} />
              <circle cx={`${cx}%`} cy={MARKER_LANE - 1} r={3} fill={marker.color} />
              <text
                x={`${cx}%`}
                y={10 + row * 14}
                textAnchor={cx > 88 ? 'end' : cx < 12 ? 'start' : 'middle'}
                fontSize={11}
                fontWeight={600}
                fill={marker.color}
              >
                {marker.label} {midiToNoteName(marker.midi)}
              </text>
            </g>
          )
        })}

        {whiteRects.map(({ midi, x }) => renderKey(midi, x, keyWidth, keyHeight, false))}
        {blackRects.map(({ midi, x }) => renderKey(midi, x, blackWidth, BLACK_HEIGHT, true))}

        {/* C の鍵盤にだけ音名を表示する */}
        {whiteRects
          .filter(({ midi }) => pitchClassOf(midi) === 0)
          .map(({ midi, x }) => (
            <text
              key={`label-${midi}`}
              x={`${x + keyWidth / 2}%`}
              y={MARKER_LANE + keyHeight + 16}
              textAnchor="middle"
              fontSize={11}
              fill={COLORS.muted}
              pointerEvents="none"
            >
              {midiToNoteName(midi)}
            </text>
          ))}
      </svg>
    </div>
  )
}
