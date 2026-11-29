/**
 * localStorage の安全なラッパー。
 * プライベートブラウズ・Cookie/サイトデータのブロック・容量超過などで localStorage が
 * 使えない場合でもアプリが落ちないよう、メモリ上の保存に切り替える(その場合はリロードで消える)。
 */
export interface SafeStorage {
  /** 本物の localStorage に読み書きできるか */
  readonly available: boolean
  get(key: string): string | null
  /** 保存に成功したら true。失敗したらメモリにだけ保持して false を返す。 */
  set(key: string, value: string): boolean
  remove(key: string): void
}

function probe(storage: Storage | undefined): Storage | null {
  if (!storage) return null
  try {
    const key = '__voicematch_probe__'
    storage.setItem(key, '1')
    storage.removeItem(key)
    return storage
  } catch {
    return null
  }
}

export function createSafeStorage(getStorage: () => Storage | undefined = () => window.localStorage): SafeStorage {
  let backing: Storage | null = null
  try {
    // localStorage へのアクセス自体が例外を投げる環境がある
    backing = probe(getStorage())
  } catch {
    backing = null
  }
  const memory = new Map<string, string>()

  return {
    available: backing !== null,
    get(key) {
      if (backing) {
        try {
          return backing.getItem(key)
        } catch {
          return memory.get(key) ?? null
        }
      }
      return memory.get(key) ?? null
    },
    set(key, value) {
      memory.set(key, value)
      if (!backing) return false
      try {
        backing.setItem(key, value)
        return true
      } catch {
        return false
      }
    },
    remove(key) {
      memory.delete(key)
      try {
        backing?.removeItem(key)
      } catch {
        // 無視
      }
    },
  }
}
