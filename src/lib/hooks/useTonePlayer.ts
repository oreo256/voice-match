import { useCallback, useEffect, useRef } from 'react'
import { TonePlayer } from '../audio/tonePlayer'

/** 試聴用の TonePlayer を画面の寿命に合わせて管理する。音量の変更も反映する。 */
export function useTonePlayer(volume: number): (midi: number) => void {
  const playerRef = useRef<TonePlayer | null>(null)

  const getPlayer = useCallback((): TonePlayer => {
    if (!playerRef.current) playerRef.current = new TonePlayer()
    return playerRef.current
  }, [])

  useEffect(() => {
    playerRef.current?.setVolume(volume)
  }, [volume])

  useEffect(
    () => () => {
      void playerRef.current?.dispose()
      playerRef.current = null
    },
    [],
  )

  return useCallback(
    (midi: number) => {
      const player = getPlayer()
      player.setVolume(volume)
      void player.play(midi)
    },
    [getPlayer, volume],
  )
}
