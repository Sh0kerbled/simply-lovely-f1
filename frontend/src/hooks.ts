import { useEffect, useState } from 'react'

/** Текущее время, тикает раз в секунду (для отсчётов). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** prefers-reduced-motion: всё движущееся становится статичным. */
export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setReduce(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduce
}

export const p2 = (n: number) => String(n).padStart(2, '0')

/** Запрос при монтировании и при смене deps. Устаревший ответ (пользователь уже выбрал другое) отбрасывается. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data: T | null; error: boolean; loading: boolean }>({ data: null, error: false, loading: true })
  useEffect(() => {
    let live = true
    set({ data: null, error: false, loading: true })
    fn().then((data) => live && set({ data, error: false, loading: false }), () => live && set({ data: null, error: true, loading: false }))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
