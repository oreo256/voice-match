import { useEffect, useRef, useState } from 'react'

/**
 * 要素の実際の幅(px)を返す。SVGを拡大縮小せず実寸で描くために使う
 * (縮小すると、スマホで文字が小さくなりすぎるため)。
 */
export function useElementWidth<T extends HTMLElement>(initial = 640) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => setWidth(Math.max(240, Math.floor(element.getBoundingClientRect().width)))
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}
