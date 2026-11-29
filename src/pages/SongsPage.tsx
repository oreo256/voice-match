import { useMemo, useState } from 'react'
import { MiniRangeBar } from '../components/charts/MiniRangeBar'
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Segmented } from '../components/ui'
import { COMMON_KEY_SHIFT_LIMIT } from '../config/measurement'
import { SONGS } from '../data'
import { DATA_QUALITY_LABELS, type Song } from '../lib/data/types'
import { formatNote } from '../lib/format'
import { useUserSource } from '../lib/hooks/useUserSource'
import {
  JUDGE_BASIS_LABELS,
  formatKeyShift,
  judgeKeyFit,
  songPeak,
  type JudgeBasis,
  type KeyFitResult,
  type UserRange,
} from '../lib/music/keyfit'
import { midiToNoteName } from '../lib/music/notes'
import { transposeRange } from '../lib/music/range'
import { hrefFor } from '../lib/router'

type FitFilter = 'all' | 'original' | 'shift'

const PAGE_SIZE = 20
const SHIFT_CHIPS = Array.from({ length: COMMON_KEY_SHIFT_LIMIT * 2 + 1 }, (_, index) => index - COMMON_KEY_SHIFT_LIMIT)

function verdictOf(fit: KeyFitResult): { tone: 'comfort' | 'chest' | 'danger'; label: string } {
  if (fit.status === 'original') return { tone: 'comfort', label: '原キーで音域に収まる' }
  if (fit.status === 'shift') return { tone: 'chest', label: `${formatKeyShift(fit.bestShift!)}で音域に収まる` }
  return { tone: 'danger', label: 'どのキーでも音域に収まらない' }
}

/** 原キーの高音・低音が、あなたの音域に対してどうなっているかを文章にする。 */
function describeOriginal(fit: KeyFitResult): string[] {
  const lines: string[] = []
  const { songSpan, userSpan } = fit
  if (fit.highOk) {
    lines.push(
      Number.isFinite(fit.highMargin)
        ? `高音: 最高音 ${midiToNoteName(songSpan.high)} は、あなたの上限 ${midiToNoteName(userSpan.high)} まで${fit.highMargin}半音の余裕があります。`
        : `高音: 最高音 ${midiToNoteName(songSpan.high)} が判定対象になっています。`,
    )
  } else {
    lines.push(`高音: 最高音 ${midiToNoteName(songSpan.high)} が、あなたの上限 ${midiToNoteName(userSpan.high)} を${Math.abs(fit.highMargin)}半音超えています。`)
  }
  if (fit.lowOk) {
    lines.push(
      `低音: 最低音 ${midiToNoteName(songSpan.low)} は、あなたの下限 ${midiToNoteName(userSpan.low)} まで${fit.lowMargin}半音の余裕があります。`,
    )
  } else {
    lines.push(`低音: 最低音 ${midiToNoteName(songSpan.low)} が、あなたの下限 ${midiToNoteName(userSpan.low)} を${Math.abs(fit.lowMargin)}半音下回っています。`)
  }
  return lines
}

function SongCard({ song, fit, user, basis }: { song: Song; fit: KeyFitResult | null; user: UserRange | null; basis: JudgeBasis }) {
  const peak = songPeak(song)
  const verdict = fit ? verdictOf(fit) : null
  const feasible = fit?.feasible ?? null
  const shifted =
    fit && fit.status === 'shift' && fit.bestShift !== null ? transposeRange(fit.songSpan, fit.bestShift) : null

  return (
    <Card as="article" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-snug">{song.title}</h2>
          <p className="text-sm text-muted">{song.artist}</p>
        </div>
        {verdict && <Badge tone={verdict.tone}>{verdict.label}</Badge>}
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div className="rounded-lg bg-surface-2 p-2.5">
          <dt className="text-xs text-muted">最低音</dt>
          <dd className="font-semibold tabular">{formatNote(song.lowest)}</dd>
        </div>
        <div className="rounded-lg bg-surface-2 p-2.5">
          <dt className="text-xs text-muted">地声最高音</dt>
          <dd className="font-semibold tabular">{song.chestHighest !== undefined ? formatNote(song.chestHighest) : <span className="font-normal text-muted">区別なし</span>}</dd>
        </div>
        <div className="rounded-lg bg-surface-2 p-2.5">
          <dt className="text-xs text-muted">裏声最高音</dt>
          <dd className="font-semibold tabular">{song.falsettoHighest !== undefined ? formatNote(song.falsettoHighest) : <span className="font-normal text-muted">区別なし</span>}</dd>
        </div>
        <div className="rounded-lg bg-surface-2 p-2.5">
          <dt className="text-xs text-muted">曲中の最高音</dt>
          <dd className="font-semibold tabular">{formatNote(peak)}</dd>
        </div>
      </dl>

      {fit && user && (
        <div className="grid gap-4 md:grid-cols-[1fr_18rem]">
          <div className="space-y-2 text-sm leading-relaxed">
            <p className="text-xs font-medium text-muted">
              判定の基準: {JUDGE_BASIS_LABELS[basis]}(原キー)
            </p>
            <ul className="space-y-1 text-text/90">
              {describeOriginal(fit).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>

            {fit.status === 'shift' && fit.bestShift !== null && (
              <p className="rounded-lg border border-chest/30 bg-chest/10 p-2.5">
                <span className="font-semibold">{formatKeyShift(fit.bestShift)}</span> で、最高音は {midiToNoteName(fit.songSpan.high + fit.bestShift)}・最低音は{' '}
                {midiToNoteName(fit.songSpan.low + fit.bestShift)} になり、音域に収まります。
                <span className="mt-1 block text-xs text-muted">
                  キーを変えると最低音も同じだけ動きます。
                  {feasible && Number.isFinite(feasible.max)
                    ? `収まるキーは ${formatKeyShift(feasible.min)} 〜 ${formatKeyShift(feasible.max)} の範囲です。`
                    : `${formatKeyShift(feasible?.min ?? fit.bestShift)} 以上であれば収まります。`}
                </span>
              </p>
            )}
            {fit.status === 'impossible' && (
              <p className="rounded-lg border border-danger/30 bg-danger/10 p-2.5">
                この曲の音域幅({fit.songSpan.high - fit.songSpan.low}半音)は、判定に使ったあなたの音域幅({fit.userSpan.high - fit.userSpan.low}半音)より
                {fit.widthShortfall}半音広いため、キーをどう変えても音域に収まりません。
                <span className="mt-1 block text-xs text-muted">
                  高音を合わせると低音が下回り、低音を合わせると高音が届かなくなります。
                </span>
              </p>
            )}
            {fit.status === 'shift' && fit.bestShift !== null && Math.abs(fit.bestShift) > COMMON_KEY_SHIFT_LIMIT && (
              <p className="text-xs text-warn">
                変更幅が±{COMMON_KEY_SHIFT_LIMIT}を超えています。カラオケ機種によっては、ここまでキーを変えられない場合があります。
              </p>
            )}
            {fit.assumptions.map((text) => (
              <p key={text} className="text-xs text-muted">
                ※ {text}
              </p>
            ))}
          </div>

          <div className="space-y-3">
            <MiniRangeBar user={fit.userSpan} song={fit.songSpan} shifted={shifted} />
            <div>
              <p className="mb-1 text-xs text-muted">キー変更ごとの判定(音域上の目安)</p>
              <ul className="grid grid-cols-7 gap-1" aria-label="キー変更ごとの判定">
                {SHIFT_CHIPS.map((shift) => {
                  const ok = feasible !== null && shift >= feasible.min && shift <= feasible.max
                  return (
                    <li
                      key={shift}
                      className={`rounded-md py-1 text-center text-[11px] font-medium tabular ${
                        ok ? 'bg-comfort/20 text-[#6ee7b7]' : 'bg-surface-2 text-muted line-through decoration-muted/60'
                      } ${shift === 0 ? 'ring-1 ring-border-strong' : ''}`}
                      aria-label={`${formatKeyShift(shift)}: ${ok ? '収まる' : '収まらない'}`}
                    >
                      {shift === 0 ? '原' : shift > 0 ? `+${shift}` : `−${Math.abs(shift)}`}
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-xs text-muted">
        <Badge tone={song.quality === 'analysis' ? 'neutral' : 'comfort'}>{DATA_QUALITY_LABELS[song.quality]}</Badge>
        <a href={song.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          出典を開く
        </a>
        <span>調査日 {song.researchedAt}</span>
      </div>
      {(song.note || song.vocalNote) && (
        <p className="text-xs leading-relaxed text-muted">
          {song.note}
          {song.note && song.vocalNote ? ' ' : ''}
          {song.vocalNote}
        </p>
      )}
    </Card>
  )
}

export function SongsPage() {
  const { options, selectedId, setSelectedId, userRange } = useUserSource()
  const [query, setQuery] = useState('')
  const [artist, setArtist] = useState<string>('all')
  const [basis, setBasis] = useState<JudgeBasis>('chest')
  const [filter, setFilter] = useState<FitFilter>('all')
  const [visible, setVisible] = useState(PAGE_SIZE)

  const hasFalsetto = userRange?.falsettoHighest !== undefined
  const hasComfort = userRange?.comfortLow !== undefined || userRange?.comfortHigh !== undefined

  const artists = useMemo(() => Array.from(new Set(SONGS.map((song) => song.artist))), [])

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return SONGS.filter((song) => {
      if (artist !== 'all' && song.artist !== artist) return false
      if (!normalized) return true
      return song.title.toLowerCase().includes(normalized) || song.artist.toLowerCase().includes(normalized)
    })
      .map((song) => ({ song, fit: userRange ? judgeKeyFit(song, userRange, basis) : null }))
      .filter(({ fit }) => {
        if (filter === 'all' || !fit) return true
        if (filter === 'original') return fit.status === 'original'
        return fit.status === 'original' || fit.status === 'shift'
      })
      .sort((a, b) => {
        if (!a.fit || !b.fit) return a.song.title.localeCompare(b.song.title, 'ja')
        // 原キー → キー変更が小さい順 → どのキーでも収まらない、の順に並べる
        const rank = (fit: KeyFitResult) => (fit.status === 'impossible' ? Infinity : Math.abs(fit.bestShift ?? 0))
        return rank(a.fit) - rank(b.fit) || a.song.title.localeCompare(b.song.title, 'ja')
      })
  }, [query, artist, userRange, basis, filter])

  return (
    <>
      <PageHeader
        title="楽曲検索・カラオケ適性診断"
        description="曲の音域とあなたの音域を比べて、原キーで歌えるか、キーを何個変えれば収まるかを調べます。"
      />

      <div className="space-y-4">
        <Notice tone="info" title="判定は「音域上の目安」です">
          音域に収まることと、実際の歌いやすさ(声量・音の跳躍・テンポ・息継ぎなど)は別です。曲データの多くは周波数解析による推定値のため、実際の音域とずれることがあります。
        </Notice>

        {!userRange && (
          <Notice tone="warn" title="声域を測定すると、各曲を判定できます">
            「地声の最低音」と「地声の最高音」を測定してください。
            <a className="ml-1 underline underline-offset-2" href={hrefFor('/measure')}>
              声域測定へ
            </a>
          </Notice>
        )}

        <Card className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-muted">
              曲名・アーティスト名で検索
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setVisible(PAGE_SIZE)
                }}
                placeholder="例: vivi、King Gnu"
                className="mt-1 block min-h-11 w-full rounded-xl border border-border-strong bg-surface-2 px-3 text-base text-text placeholder:text-muted/60"
              />
            </label>
            <label className="block text-sm text-muted">
              アーティスト
              <select
                value={artist}
                onChange={(event) => {
                  setArtist(event.target.value)
                  setVisible(PAGE_SIZE)
                }}
                className="mt-1 block min-h-11 w-full rounded-xl border border-border-strong bg-surface-2 px-3 text-base text-text"
              >
                <option value="all">すべて</option>
                {artists.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {userRange && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <div>
                <p className="mb-1 text-xs text-muted">判定に使うあなたの音域</p>
                <Segmented
                  label="判定に使う音域"
                  value={basis}
                  onChange={(value) => {
                    setBasis(value)
                    setVisible(PAGE_SIZE)
                  }}
                  options={[
                    { value: 'chest', label: JUDGE_BASIS_LABELS.chest },
                    { value: 'falsetto', label: JUDGE_BASIS_LABELS.falsetto },
                    { value: 'comfortable', label: JUDGE_BASIS_LABELS.comfortable },
                  ]}
                />
                {basis === 'falsetto' && !hasFalsetto && <p className="mt-1 text-xs text-warn">裏声の最高音が未測定のため、地声の最高音で判定します。</p>}
                {basis === 'comfortable' && !hasComfort && <p className="mt-1 text-xs text-warn">「無理なく歌える音域」が未測定のため、地声の範囲で判定します。</p>}
              </div>
              <div>
                <p className="mb-1 text-xs text-muted">表示</p>
                <Segmented
                  label="表示する曲"
                  value={filter}
                  onChange={(value) => {
                    setFilter(value)
                    setVisible(PAGE_SIZE)
                  }}
                  options={[
                    { value: 'all', label: 'すべて' },
                    { value: 'original', label: '原キーで歌える' },
                    { value: 'shift', label: 'キー変更で歌える' },
                  ]}
                />
              </div>
              {options.length > 1 && (
                <label className="text-xs text-muted">
                  <span className="mb-1 block">測定結果</span>
                  <select
                    value={selectedId}
                    onChange={(event) => setSelectedId(event.target.value)}
                    className="min-h-9 rounded-lg border border-border-strong bg-surface-2 px-2 text-sm text-text"
                  >
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </Card>

        <p className="text-sm text-muted" role="status">
          {results.length}曲が見つかりました(収録 {SONGS.length}曲{results.length > visible ? `・${visible}曲を表示中` : ''})
        </p>

        {results.length === 0 ? (
          <EmptyState title="条件に合う曲がありません">検索語や絞り込みを変えてみてください。</EmptyState>
        ) : (
          <>
            <ul className="space-y-3">
              {results.slice(0, visible).map(({ song, fit }) => (
                <li key={song.id}>
                  <SongCard song={song} fit={fit} user={userRange} basis={basis} />
                </li>
              ))}
            </ul>
            {results.length > visible && (
              <div className="flex justify-center">
                <Button onClick={() => setVisible((count) => count + PAGE_SIZE)}>
                  さらに表示({results.length - visible}曲)
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
