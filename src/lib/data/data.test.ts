import { describe, expect, it } from 'vitest'
import { ARTISTS, SONGS } from '../../data'
import { parseNoteName } from '../music/notes'
import { DataValidationError, parseArtist, parseCatalog, parseSong } from './schema'
import { compareWithSongStats, computeSongStats, songsOfArtist } from './stats'

const n = (name: string): number => parseNoteName(name)!

const validArtist = {
  id: 'a',
  name: 'テスト',
  group: null,
  creditedNames: ['テスト'],
  actualLimits: { lowest: null, chestHighest: null, falsettoHighest: null, sources: [] },
  sources: [{ label: '出典', url: 'https://example.com/' }],
  notes: [],
  researchedAt: '2026-11-29',
}

const validSong = {
  id: 's',
  title: '曲',
  artist: 'テスト',
  vocalistId: 'a',
  lowest: 'mid1C',
  highest: 'hiA',
  quality: 'analysis',
  sourceUrl: 'https://example.com/song',
  researchedAt: '2026-11-29',
}

describe('同梱データ(アーティスト・楽曲)', () => {
  it('初期アーティスト5人が揃っている', () => {
    expect(ARTISTS.map((artist) => artist.name)).toEqual(['米津玄師', '井口理', 'Fukase', '山口一郎', '星野源'])
    expect(ARTISTS.find((artist) => artist.name === '井口理')?.group).toBe('King Gnu')
    expect(ARTISTS.find((artist) => artist.name === 'Fukase')?.group).toBe('SEKAI NO OWARI')
    expect(ARTISTS.find((artist) => artist.name === '山口一郎')?.group).toBe('サカナクション')
  })

  it('すべてのアーティストに出典URL・補足・調査日がある', () => {
    for (const artist of ARTISTS) {
      expect(artist.sources.length, artist.name).toBeGreaterThan(0)
      expect(artist.notes.length, artist.name).toBeGreaterThan(0)
      expect(artist.researchedAt, artist.name).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      for (const source of artist.sources) expect(source.url).toMatch(/^https:\/\//)
    }
  })

  it('確認できていない「実際の発声限界」は推測で埋めず、未確認(null)のまま', () => {
    for (const artist of ARTISTS) {
      expect(artist.actualLimits.lowest, artist.name).toBeNull()
      expect(artist.actualLimits.chestHighest, artist.name).toBeNull()
      expect(artist.actualLimits.falsettoHighest, artist.name).toBeNull()
    }
  })

  it('すべての楽曲に出典URLと調査日があり、音域が矛盾していない', () => {
    expect(SONGS.length).toBeGreaterThanOrEqual(30)
    for (const song of SONGS) {
      expect(song.sourceUrl, song.title).toMatch(/^https:\/\/keytube\.net\/song\/detail\/\d+$/)
      expect(song.researchedAt, song.title).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const peak = Math.max(...[song.chestHighest, song.falsettoHighest, song.highest].filter((v): v is number => v !== undefined))
      expect(peak, song.title).toBeGreaterThanOrEqual(song.lowest)
    }
  })

  it('King Gnuの楽曲は歌唱者が未確認なので、井口理には紐づけない(常田大希との混同防止)', () => {
    const kingGnu = SONGS.filter((song) => song.artist === 'King Gnu')
    expect(kingGnu.length).toBeGreaterThan(0)
    for (const song of kingGnu) {
      expect(song.vocalistId, song.title).toBeUndefined()
      expect(song.vocalNote, song.title).toContain('井口理')
    }
    expect(songsOfArtist(SONGS, 'iguchi-satoru')).toEqual([])
    expect(computeSongStats(songsOfArtist(SONGS, 'iguchi-satoru')).songCount).toBe(0)
  })

  it('出典ページ内で情報が食い違っていた曲は収録していない', () => {
    const titles = SONGS.map((song) => song.title)
    for (const excluded of ['スローモーション', '陽炎', '白波トップウォーター']) {
      expect(titles).not.toContain(excluded)
    }
  })

  it('楽曲上の音域は、収録曲から計算される(Fukase)', () => {
    const stats = computeSongStats(songsOfArtist(SONGS, 'fukase'))
    expect(stats.songCount).toBe(9)
    expect(stats.lowest).toBe(n('B2')) // family
    expect(stats.highest).toBe(n('C#5')) // すべてが壊れた夜に
    expect(stats.averagePeak).not.toBeNull()
    expect(stats.averagePeak!).toBeGreaterThan(n('F4'))
    expect(stats.averagePeak!).toBeLessThan(n('C#5'))
  })

  it('地声/裏声が区別された曲(vivi)だけが、地声・裏声の集計に入る', () => {
    const stats = computeSongStats(songsOfArtist(SONGS, 'yonezu-kenshi'))
    expect(stats.chest).toEqual({ count: 1, highest: n('F4'), average: n('F4') })
    expect(stats.falsetto).toEqual({ count: 1, highest: n('G#4') })
  })
})

describe('データの検証(追加ミスを読み込み時に検出する)', () => {
  it('正しいデータは読み込める', () => {
    const artist = parseArtist(validArtist)
    expect(artist.name).toBe('テスト')
    const song = parseSong(validSong)
    expect(song.lowest).toBe(n('C3'))
    expect(song.highest).toBe(n('A4'))
  })

  it('音名は国際式でもカラオケ式でも書ける', () => {
    expect(parseSong({ ...validSong, lowest: 'C3', highest: 'A4' }).lowest).toBe(n('C3'))
    expect(parseSong({ ...validSong, lowest: 'mid1C', highest: 'hiA' }).highest).toBe(n('A4'))
  })

  it('解釈できない音名はエラー(どこが悪いか分かるメッセージ付き)', () => {
    expect(() => parseSong({ ...validSong, lowest: 'ド' }, 'songs[3]')).toThrow(/songs\[3\]\.lowest/)
    expect(() => parseSong({ ...validSong, highest: 'mid3Z' })).toThrow(DataValidationError)
  })

  it('最高音が最低音より低い、または高音が一つも無い曲はエラー', () => {
    expect(() => parseSong({ ...validSong, lowest: 'hiA', highest: 'mid1C' })).toThrow(/最高音が最低音より低く/)
    expect(() => parseSong({ ...validSong, highest: undefined })).toThrow(/いずれかが必要/)
    expect(() =>
      parseSong({ ...validSong, highest: undefined, chestHighest: 'mid2G#', falsettoHighest: 'mid2F' }),
    ).toThrow(/裏声最高音が地声最高音より低く/)
  })

  it('日付・URL・品質の形式を検証する', () => {
    expect(() => parseSong({ ...validSong, researchedAt: '2026/11/29' })).toThrow(/YYYY-MM-DD/)
    expect(() => parseSong({ ...validSong, sourceUrl: 'keytube.net/x' })).toThrow(/http/)
    expect(() => parseSong({ ...validSong, quality: 'good' })).toThrow(/supervised/)
  })

  it('発声限界に値を入れるときは、出典を必須にする(推測で埋めさせない)', () => {
    const withValue = { ...validArtist, actualLimits: { lowest: 'mid1C', chestHighest: null, falsettoHighest: null, sources: [] } }
    expect(() => parseArtist(withValue)).toThrow(/出典/)
    const withSource = {
      ...validArtist,
      actualLimits: {
        lowest: 'mid1C',
        chestHighest: null,
        falsettoHighest: null,
        sources: [{ label: '公式', url: 'https://example.com/official' }],
      },
    }
    expect(parseArtist(withSource).actualLimits.lowest).toBe(n('C3'))
  })

  it('ID重複と、存在しないアーティストへの参照を検出する', () => {
    expect(() => parseCatalog([validArtist, validArtist], [])).toThrow(/重複/)
    expect(() => parseCatalog([validArtist], [validSong, validSong])).toThrow(/重複/)
    expect(() => parseCatalog([validArtist], [{ ...validSong, vocalistId: 'nobody' }])).toThrow(/対応するアーティスト/)
    expect(parseCatalog([validArtist], [validSong]).songs).toHaveLength(1)
  })
})

describe('アーティストとの比較計算', () => {
  const songs = [
    parseSong({ ...validSong, id: '1', lowest: 'C3', highest: 'G4' }),
    parseSong({ ...validSong, id: '2', lowest: 'D3', highest: 'C5' }),
    parseSong({ ...validSong, id: '3', lowest: 'E3', highest: 'A4' }),
  ]
  const stats = computeSongStats(songs)

  it('楽曲上の最低音・最高音・最高音の平均', () => {
    expect(stats.lowest).toBe(n('C3'))
    expect(stats.highest).toBe(n('C5'))
    expect(stats.averagePeak).toBeCloseTo((n('G4') + n('C5') + n('A4')) / 3, 10)
  })

  it('最高音・最低音の差(半音)と、重複範囲', () => {
    const user = { lowest: n('A2'), chestHighest: n('A4'), falsettoHighest: n('E5') }
    const result = compareWithSongStats(user, stats)
    expect(result.hasSongData).toBe(true)
    expect(result.lowestDiff).toBe(-3) // A2 は C3 より3半音低い
    expect(result.chestVsPeak).toBe(-3) // A4 は C5 より3半音低い
    expect(result.falsettoVsPeak).toBe(4) // E5 は C5 より4半音高い
    expect(result.overlapChest).toEqual({ low: n('C3'), high: n('A4') }) // C3〜A4
    expect(result.overlapFull).toEqual({ low: n('C3'), high: n('C5') })
    expect(result.coverageChest).toBeCloseTo(21 / 24, 10)
    expect(result.coverageFull).toBe(1)
    expect(result.chestVsAveragePeak).toBeCloseTo(n('A4') - stats.averagePeak!, 10)
  })

  it('裏声が未測定なら、裏声との比較は null', () => {
    const result = compareWithSongStats({ lowest: n('A2'), chestHighest: n('A4') }, stats)
    expect(result.falsettoVsPeak).toBeNull()
    expect(result.overlapFull).toEqual(result.overlapChest)
  })

  it('音域が重ならない場合は重複なし', () => {
    const result = compareWithSongStats({ lowest: n('C2'), chestHighest: n('A2') }, stats)
    expect(result.overlapChest).toBeNull()
    expect(result.coverageChest).toBe(0)
  })

  it('楽曲データが無いアーティストは、比較できない', () => {
    const result = compareWithSongStats({ lowest: n('C2'), chestHighest: n('A4') }, computeSongStats([]))
    expect(result.hasSongData).toBe(false)
    expect(result.lowestDiff).toBeNull()
  })
})
