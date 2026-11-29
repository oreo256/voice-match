/**
 * アーティスト・楽曲データの読み込み口。
 *
 * - アーティスト: src/data/artists.json
 * - 楽曲: src/data/songs/*.json (1ファイル = 楽曲の配列。ファイルを追加するだけで読み込まれる)
 *
 * 追加方法は README.md の「データの追加方法」を参照。
 */
import { parseCatalog } from '../lib/data/schema'
import type { Artist, Song } from '../lib/data/types'
import artistsJson from './artists.json'

const songModules = import.meta.glob<unknown[]>('./songs/*.json', { eager: true, import: 'default' })

const catalog = parseCatalog(
  artistsJson,
  Object.keys(songModules)
    .sort()
    .flatMap((path) => songModules[path]),
)

export const ARTISTS: readonly Artist[] = catalog.artists
export const SONGS: readonly Song[] = catalog.songs

export function findArtist(id: string): Artist | undefined {
  return ARTISTS.find((artist) => artist.id === id)
}
