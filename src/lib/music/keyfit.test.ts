import { describe, expect, it } from 'vitest'
import { formatKeyShift, judgeKeyFit, pickClosestShift, songPeak, type SongRange, type UserRange } from './keyfit'
import { parseNoteName } from './notes'

const n = (name: string): number => parseNoteName(name)!

/** E2〜A4(地声)、裏声は C5 まで */
const user: UserRange = { lowest: n('E2'), chestHighest: n('A4'), falsettoHighest: n('C5') }

describe('キー変更の計算', () => {
  it('原キーで収まる', () => {
    const song: SongRange = { lowest: n('C3'), highest: n('G4') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('original')
    expect(result.bestShift).toBe(0)
    expect(result.lowOk).toBe(true)
    expect(result.highOk).toBe(true)
    expect(result.feasible).toEqual({ min: -8, max: 2 })
  })

  it('高音が超えているときは、キーを下げれば収まる', () => {
    // 最高音 C5 は A4 を3半音超える。最低音 E3 は 5半音の余裕があるので -3 で収まる。
    const song: SongRange = { lowest: n('E3'), highest: n('C5') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('shift')
    expect(result.highOk).toBe(false)
    expect(result.lowOk).toBe(true)
    expect(result.highMargin).toBe(-3)
    expect(result.bestShift).toBe(-3)
  })

  it('低音が下回っているときは、キーを上げれば収まる', () => {
    // 最低音 C2 は E2 を4半音下回る。最高音 E4 は A4 まで5半音の余裕があるので +4 で収まる。
    const song: SongRange = { lowest: n('C2'), highest: n('E4') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('shift')
    expect(result.lowOk).toBe(false)
    expect(result.lowMargin).toBe(-4)
    expect(result.bestShift).toBe(4)
  })

  it('キーを変えると最低音も動くので、最高音だけを見て下げると低音が下回ることがある', () => {
    // 最高音 B4 は A4 を2半音超える → 2半音下げたい。
    // ところが最低音 F2 は E2 の1半音上しか余裕が無く、2半音下げると D#2 になって下回る。
    // 曲の幅(F2〜B4 = 30半音)が、あなたの幅(E2〜A4 = 29半音)より1半音広いので、どのキーでも収まらない。
    const song: SongRange = { lowest: n('F2'), highest: n('B4') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('impossible')
    expect(result.bestShift).toBeNull()
    expect(result.feasible).toBeNull()
    expect(result.widthShortfall).toBe(1)
    expect(result.highMargin).toBe(-2)
    expect(result.lowMargin).toBe(1)
  })

  it('音域幅が足りない曲は、どのキーでも収まらない', () => {
    // 曲の幅 = 36半音(C2〜C5)、あなたの幅 = 29半音(E2〜A4)。7半音足りない。
    const song: SongRange = { lowest: n('C2'), highest: n('C5') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('impossible')
    expect(result.bestShift).toBeNull()
    expect(result.widthShortfall).toBe(7)
  })

  it('音域幅がぴったり同じなら、1つのキーだけが収まる', () => {
    const exact: SongRange = { lowest: n('C3'), highest: n('C3') + 29 } // 幅 29半音 = あなたの幅
    const result = judgeKeyFit(exact, user, 'chest')
    expect(result.feasible).toEqual({ min: -8, max: -8 })
    expect(result.bestShift).toBe(-8)
  })

  it('収まるキーが複数あるときは、原キーに最も近いものを選ぶ', () => {
    expect(pickClosestShift(2, 6)).toBe(2)
    expect(pickClosestShift(-6, -2)).toBe(-2)
    expect(pickClosestShift(-3, 5)).toBe(0)
    expect(pickClosestShift(0, 0)).toBe(0)
    expect(() => pickClosestShift(3, 1)).toThrow()
  })

  it('+方向に下限があるとき、下限より高いキーが選ばれる', () => {
    const song: SongRange = { lowest: n('C2'), highest: n('C3') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.feasible).toEqual({ min: 4, max: n('A4') - n('C3') })
    expect(result.bestShift).toBe(4)
  })

  it('収まる範囲の端でちょうど収まる(境界)', () => {
    const song: SongRange = { lowest: n('E2'), highest: n('A4') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.status).toBe('original')
    expect(result.feasible).toEqual({ min: 0, max: 0 })
  })
})

describe('地声・裏声の区別がある曲', () => {
  const vivi: SongRange = { lowest: n('A#2'), chestHighest: n('F4'), falsettoHighest: n('G#4') }

  it('地声と裏声の両方の最高音を、それぞれの限界で判定する', () => {
    const result = judgeKeyFit(vivi, user, 'chest')
    expect(result.status).toBe('original')
    expect(result.assumptions).toEqual([])
  })

  it('裏声パートが届かないとき、それに合わせてキーを下げる必要がある', () => {
    const lowFalsetto: UserRange = { lowest: n('E2'), chestHighest: n('A4'), falsettoHighest: n('F4') }
    const result = judgeKeyFit(vivi, lowFalsetto, 'chest')
    expect(result.status).toBe('shift')
    expect(result.bestShift).toBe(-3) // 裏声の最高音 G#4 → F4(3半音下げる)
    expect(result.highOk).toBe(false)
  })

  it('裏声が未測定なら、裏声パートは判定に含めず、その旨を伝える', () => {
    const noFalsetto: UserRange = { lowest: n('E2'), chestHighest: n('A4') }
    const result = judgeKeyFit(vivi, noFalsetto, 'chest')
    expect(result.status).toBe('original')
    expect(result.assumptions.some((text) => text.includes('裏声'))).toBe(true)
  })

  it('地声と裏声が区別されない最高音は、地声として判定する(注意書き付き)', () => {
    const song: SongRange = { lowest: n('C3'), highest: n('C5') }
    const result = judgeKeyFit(song, user, 'chest')
    expect(result.highOk).toBe(false)
    expect(result.assumptions.length).toBe(1)
  })

  it('「裏声を含む」基準なら、同じ曲が原キーで収まる', () => {
    const song: SongRange = { lowest: n('C3'), highest: n('C5') }
    const result = judgeKeyFit(song, user, 'falsetto')
    expect(result.status).toBe('original')
    expect(result.userSpan).toEqual({ low: n('E2'), high: n('C5') })
  })

  it('曲の最高音は地声・裏声・区別なしのうち最大', () => {
    expect(songPeak(vivi)).toBe(n('G#4'))
    expect(songPeak({ lowest: 50, highest: 70 })).toBe(70)
  })
})

describe('無理なく歌える音域での判定', () => {
  const withComfort: UserRange = { ...user, comfortLow: n('A2'), comfortHigh: n('E4') }

  it('無理なく歌える音域の中だけで判定する', () => {
    const song: SongRange = { lowest: n('C3'), highest: n('G4') }
    const result = judgeKeyFit(song, withComfort, 'comfortable')
    expect(result.status).toBe('shift')
    expect(result.bestShift).toBe(-3) // G4 → E4
  })

  it('未測定の側は地声の限界で代用し、その旨を伝える', () => {
    const half: UserRange = { ...user, comfortHigh: n('E4') }
    const result = judgeKeyFit({ lowest: n('C3'), highest: n('E4') }, half, 'comfortable')
    expect(result.status).toBe('original')
    expect(result.assumptions.length).toBe(1)
  })
})

describe('表示', () => {
  it('キー変更のラベル', () => {
    expect(formatKeyShift(0)).toBe('原キー')
    expect(formatKeyShift(2)).toBe('キー+2')
    expect(formatKeyShift(-3)).toBe('キー−3')
  })
})
