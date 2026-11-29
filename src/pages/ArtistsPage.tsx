import { useMemo, useState } from 'react'
import { RangeComparisonChart, type BarRow, type BarSegment } from '../components/charts/RangeComparisonChart'
import { Badge, Card, EmptyState, Legend, Notice, PageHeader, SectionTitle } from '../components/ui'
import { ARTISTS, SONGS, findArtist } from '../data'
import { DATA_QUALITY_LABELS } from '../lib/data/types'
import { compareWithSongStats, computeSongStats, songsOfArtist } from '../lib/data/stats'
import { describeDiff, formatNote } from '../lib/format'
import { useUserSource } from '../lib/hooks/useUserSource'
import { songPeak } from '../lib/music/keyfit'
import { midiToNoteName } from '../lib/music/notes'
import { rangeWidthSemitones } from '../lib/music/range'
import { hrefFor } from '../lib/router'
import { COLORS } from '../lib/theme'

function Metric({ title, value, detail, reference = true }: { title: string; value: string; detail: string; reference?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-muted">{title}</p>
        {reference && <Badge tone="warn">参考値</Badge>}
      </div>
      <p className="mt-1 text-xl font-bold leading-snug tabular">{value}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">{detail}</p>
    </div>
  )
}

export function ArtistsPage() {
  const { options, selectedId, setSelectedId, userRange } = useUserSource()
  const [artistId, setArtistId] = useState(ARTISTS[0].id)
  const artist = findArtist(artistId) ?? ARTISTS[0]

  const songs = useMemo(() => songsOfArtist(SONGS, artist.id), [artist.id])
  const stats = useMemo(() => computeSongStats(songs), [songs])
  const comparison = useMemo(() => (userRange ? compareWithSongStats(userRange, stats) : null), [userRange, stats])
  const creditedSongs = SONGS.filter((song) => artist.creditedNames.includes(song.artist))
  const unattributed = creditedSongs.filter((song) => song.vocalistId !== artist.id)

  const limits = artist.actualLimits
  const hasActualLimits = limits.lowest !== null || limits.chestHighest !== null || limits.falsettoHighest !== null

  const rows = useMemo<BarRow[]>(() => {
    const list: BarRow[] = []
    if (userRange) {
      const segments: BarSegment[] = [
        { from: userRange.lowest, to: userRange.chestHighest, color: COLORS.chest, label: `あなたの地声: ${midiToNoteName(userRange.lowest)}〜${midiToNoteName(userRange.chestHighest)}` },
      ]
      if (userRange.falsettoHighest !== undefined && userRange.falsettoHighest > userRange.chestHighest) {
        segments.push({
          from: userRange.chestHighest + 1,
          to: userRange.falsettoHighest,
          color: COLORS.falsetto,
          label: `あなたの裏声域: 〜${midiToNoteName(userRange.falsettoHighest)}`,
        })
      }
      list.push({ key: 'you', label: 'あなた', sublabel: '地声(青)+裏声(紫)', segments })
      if (userRange.comfortLow !== undefined && userRange.comfortHigh !== undefined) {
        list.push({
          key: 'you-comfort',
          label: 'あなた',
          sublabel: '無理なく歌える音域',
          segments: [
            {
              from: userRange.comfortLow,
              to: userRange.comfortHigh,
              color: COLORS.comfort,
              label: `無理なく歌える音域: ${midiToNoteName(userRange.comfortLow)}〜${midiToNoteName(userRange.comfortHigh)}`,
            },
          ],
        })
      }
    }

    if (stats.lowest !== null && stats.highest !== null && stats.averagePeak !== null) {
      list.push({
        key: 'artist-songs',
        label: artist.name,
        sublabel: `楽曲上の音域(収録${stats.songCount}曲・参考値)`,
        segments: [
          {
            from: stats.lowest,
            to: stats.highest,
            color: COLORS.artist,
            hatched: true,
            label: `楽曲上の音域(地声・裏声の区別なし): ${midiToNoteName(stats.lowest)}〜${midiToNoteName(stats.highest)}`,
          },
        ],
        ticks: [{ midi: Math.round(stats.averagePeak), label: '各曲の最高音の平均', color: COLORS.text }],
      })
    } else {
      list.push({
        key: 'artist-songs',
        label: artist.name,
        sublabel: '楽曲上の音域',
        segments: [],
        placeholder: '比較に使える楽曲データがありません',
      })
    }

    if (hasActualLimits && limits.lowest !== null && limits.chestHighest !== null) {
      const segments: BarSegment[] = [
        { from: limits.lowest, to: limits.chestHighest, color: COLORS.chest, label: '実際の発声限界(地声)' },
      ]
      if (limits.falsettoHighest !== null && limits.falsettoHighest > limits.chestHighest) {
        segments.push({ from: limits.chestHighest + 1, to: limits.falsettoHighest, color: COLORS.falsetto, label: '実際の発声限界(裏声)' })
      }
      list.push({ key: 'artist-actual', label: artist.name, sublabel: '実際の発声限界', segments })
    } else {
      list.push({
        key: 'artist-actual',
        label: artist.name,
        sublabel: '実際の発声限界',
        segments: [],
        placeholder: '未確認(信頼できる出典が見つかっていません)',
      })
    }
    return list
  }, [userRange, stats, artist.name, hasActualLimits, limits])

  const highlight = comparison?.overlapChest
    ? { range: comparison.overlapChest, label: `重複範囲(地声): ${midiToNoteName(comparison.overlapChest.low)}〜${midiToNoteName(comparison.overlapChest.high)}` }
    : null

  return (
    <>
      <PageHeader
        title="アーティスト比較"
        description="あなたの音域と、ボーカリストの楽曲上の音域を、同じ音程軸で比べます。"
      />

      <div className="space-y-4">
        <Notice tone="warn" title="アーティスト側の数値は「楽曲上の音域」の参考値です">
          本人の実際の発声限界(最低音・地声最高音・裏声最高音)は、信頼できる公開情報が見つかっていないため「未確認」です。
          ここで比較するのは、収録した少数の楽曲で使われている音域で、その多くは声の周波数解析による推定値です。
        </Notice>

        <div className="flex flex-wrap items-center gap-3">
          <div role="radiogroup" aria-label="アーティストを選択" className="flex flex-wrap gap-2">
            {ARTISTS.map((candidate) => {
              const selected = candidate.id === artist.id
              return (
                <button
                  key={candidate.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setArtistId(candidate.id)}
                  className={`min-h-11 rounded-xl border px-3.5 text-left transition ${
                    selected ? 'border-chest bg-surface-3' : 'border-border bg-surface hover:bg-surface-2'
                  }`}
                >
                  <span className="block text-sm font-semibold leading-tight">{candidate.name}</span>
                  {candidate.group && <span className="block text-[11px] leading-tight text-muted">{candidate.group}</span>}
                </button>
              )
            })}
          </div>
        </div>

        {options.length > 1 && (
          <label className="flex flex-wrap items-center gap-2 text-sm text-muted">
            比較に使うあなたの測定結果
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
              className="min-h-10 rounded-lg border border-border-strong bg-surface-2 px-3 text-text"
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {!userRange && (
          <Notice tone="info" title="声域を測定すると、あなたの音域を重ねて比較できます">
            「地声の最低音」と「地声の最高音」を測定してください。
            <a className="ml-1 underline underline-offset-2" href={hrefFor('/measure')}>
              声域測定へ
            </a>
          </Notice>
        )}

        <Card aria-labelledby="chart-title">
          <SectionTitle id="chart-title">
            {artist.name}
            {artist.group && <span className="ml-2 text-sm font-normal text-muted">({artist.group})</span>}
          </SectionTitle>
          <RangeComparisonChart
            rows={rows}
            highlight={highlight}
            ariaLabel={`${artist.name}の楽曲上の音域と、あなたの音域の比較グラフ`}
          />
          <div className="mt-3">
            <Legend
              items={[
                { color: COLORS.chest, label: 'あなたの地声' },
                { color: COLORS.falsetto, label: 'あなたの裏声域' },
                { color: COLORS.comfort, label: '無理なく歌える音域' },
                { color: COLORS.artist, label: '楽曲上の音域(斜線: 地声・裏声の区別なし)' },
              ]}
            />
            <p className="mt-2 text-xs leading-relaxed text-muted">
              ▼は収録曲の最高音の平均。薄い緑の縦帯は、あなたの地声音域と楽曲上の音域が重なる範囲です。上段に音名、下段にカラオケ表記を示しています。
            </p>
          </div>
        </Card>

        {artist.id === 'iguchi-satoru' && (
          <Notice tone="info" title="King Gnuの歌唱パートについて">
            King Gnuでは、井口理と常田大希の歌唱パートが曲ごとに混在します。出典の曲別データは歌唱者を区別していないため、井口理の音域として集計していません。
            歌唱者が井口理だと確認できた楽曲データを追加すると、ここに反映されます。
          </Notice>
        )}

        {comparison?.hasSongData && userRange && stats.lowest !== null && stats.highest !== null && stats.averagePeak !== null && (
          <section aria-labelledby="metrics-title">
            <SectionTitle id="metrics-title">あなたとの差(半音単位)</SectionTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <Metric
                title="最低音の差"
                value={
                  comparison.lowestDiff === 0
                    ? '同じ高さ'
                    : `あなたの方が${describeDiff(comparison.lowestDiff!, '高い', '低い')}`
                }
                detail={`あなたの最低音 ${formatNote(userRange.lowest)} / 楽曲上の最低音 ${formatNote(stats.lowest)}`}
              />
              <Metric
                title="地声最高音の差(楽曲上の最高音との比較)"
                value={
                  comparison.chestVsPeak === 0
                    ? '同じ高さ'
                    : comparison.chestVsPeak! > 0
                      ? `あなたの地声が${comparison.chestVsPeak}半音高い`
                      : `あなたの地声は${Math.abs(comparison.chestVsPeak!)}半音届かない`
                }
                detail={`あなたの地声最高音 ${formatNote(userRange.chestHighest)} / 楽曲上の最高音 ${formatNote(stats.highest)}(地声・裏声の区別なし)${
                  comparison.falsettoVsPeak !== null
                    ? `。裏声を含めると ${describeDiff(comparison.falsettoVsPeak, '高い', '低い')}`
                    : ''
                }`}
              />
              <Metric
                title="音域の重複範囲"
                value={
                  comparison.overlapChest
                    ? `${midiToNoteName(comparison.overlapChest.low)}〜${midiToNoteName(comparison.overlapChest.high)}(${rangeWidthSemitones(comparison.overlapChest)}半音)`
                    : '重なりなし'
                }
                detail={`地声音域で、楽曲上の音域の ${Math.round((comparison.coverageChest ?? 0) * 100)}% をカバー${
                  comparison.overlapFull && comparison.coverageFull !== null && userRange.falsettoHighest !== undefined
                    ? `。裏声を含めると ${Math.round(comparison.coverageFull * 100)}%`
                    : ''
                }`}
              />
              <Metric
                title="各曲の最高音の平均との比較"
                value={
                  Math.abs(comparison.chestVsAveragePeak!) < 0.05
                    ? '平均とほぼ同じ高さ'
                    : `あなたの地声が平均より${describeDiff(comparison.chestVsAveragePeak!, '高い', '低い')}`
                }
                detail={`各曲の最高音の平均は ${midiToNoteName(Math.round(stats.averagePeak))} 付近です。収録${stats.songCount}曲の平均で、地声・裏声は区別していません。`}
              />
            </div>
          </section>
        )}

        {comparison && !comparison.hasSongData && (
          <EmptyState title="この人の楽曲データがまだありません">
            歌唱者が確認できた楽曲データを追加すると、比較できるようになります。追加方法はREADMEをご覧ください。
          </EmptyState>
        )}

        <Card aria-labelledby="data-title">
          <SectionTitle id="data-title">データの内訳(実際の発声限界と、楽曲上の音域は別物です)</SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">実際の発声限界</h3>
                <Badge tone={hasActualLimits ? 'comfort' : 'neutral'}>{hasActualLimits ? '出典あり' : '未確認'}</Badge>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                {(
                  [
                    ['最低音', limits.lowest],
                    ['地声の最高音', limits.chestHighest],
                    ['裏声の最高音', limits.falsettoHighest],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="tabular">{value !== null ? formatNote(value) : <span className="text-muted">未確認</span>}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-xl border border-border bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">楽曲上の音域</h3>
                <Badge tone="warn">参考値・{stats.songCount}曲</Badge>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">楽曲上の最低音</dt>
                  <dd className="tabular">{stats.lowest !== null ? formatNote(stats.lowest) : '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">楽曲上の最高音(地声・裏声の区別なし)</dt>
                  <dd className="tabular">{stats.highest !== null ? formatNote(stats.highest) : '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">各曲の最高音の平均</dt>
                  <dd className="tabular">{stats.averagePeak !== null ? `${midiToNoteName(Math.round(stats.averagePeak))} 付近` : '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">地声最高音が判明している曲</dt>
                  <dd className="tabular">
                    {stats.chest.count > 0 && stats.chest.highest !== null
                      ? `${stats.chest.count}曲(最高 ${midiToNoteName(stats.chest.highest)})`
                      : '0曲(未確認)'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">裏声最高音が判明している曲</dt>
                  <dd className="tabular">
                    {stats.falsetto.count > 0 && stats.falsetto.highest !== null
                      ? `${stats.falsetto.count}曲(最高 ${midiToNoteName(stats.falsetto.highest)})`
                      : '0曲(未確認)'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {stats.songCount > 0 && (
            <details className="mt-4 rounded-xl border border-border bg-surface-2 p-4">
              <summary className="cursor-pointer text-sm font-semibold">集計に使った楽曲({stats.songCount}曲)</summary>
              <ul className="mt-3 divide-y divide-border text-sm">
                {songs.map((song) => (
                  <li key={song.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                    <span className="font-medium">{song.title}</span>
                    <span className="flex flex-wrap items-center gap-2 text-muted">
                      <span className="tabular text-text">
                        {midiToNoteName(song.lowest)}〜{midiToNoteName(songPeak(song))}
                      </span>
                      <Badge tone={song.quality === 'analysis' ? 'neutral' : 'comfort'}>{DATA_QUALITY_LABELS[song.quality]}</Badge>
                      <a href={song.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        出典
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {unattributed.length > 0 && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              「{artist.creditedNames.join('・')}」名義の楽曲のうち、歌唱者が確認できない{unattributed.length}曲は集計に含めていません。
            </p>
          )}
        </Card>

        <Card aria-labelledby="notes-title">
          <SectionTitle id="notes-title">補足・出典</SectionTitle>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text/90">
            {artist.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <h3 className="mb-2 mt-4 text-sm font-semibold">出典</h3>
          <ul className="space-y-2 text-sm">
            {artist.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-medium text-chest underline underline-offset-2">
                  {source.label}
                </a>
                {source.note && <p className="mt-0.5 text-muted">{source.note}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">調査日: {artist.researchedAt}</p>
        </Card>
      </div>
    </>
  )
}
