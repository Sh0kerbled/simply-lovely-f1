import { common, useT } from '../i18n'
import { p2, useNow, useReducedMotion } from '../hooks'

/** Отсчёт до момента `to` (ms UTC). Каждая цифра «падает» при смене — key заставляет React перемонтировать её. */
export function Countdown({ to, size = 46 }: { to: number; size?: number }) {
  const L = useT(common)
  const now = useNow()
  const reduce = useReducedMotion()
  const sec = Math.floor(Math.max(0, to - now) / 1000)
  const parts = [Math.floor(sec / 86400), Math.floor((sec % 86400) / 3600), Math.floor((sec % 3600) / 60), sec % 60]
  const labels = [L.d, L.h, L.m, L.s]
  return (
    <div role="timer" aria-label={L.toStart} style={{ display: 'flex', gap: 28, alignItems: 'flex-end' }}>
      {parts.map((n, i) => (
        <div key={i}>
          <div style={{ overflow: 'hidden' }}>
            <div key={reduce ? 0 : n} className={'w cdv ' + (reduce ? '' : 'ta')} style={{ fontWeight: 500, fontSize: size, lineHeight: 1, letterSpacing: '-.03em' }}>{p2(n)}</div>
          </div>
          <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text3)' }}>{labels[i]}</div>
        </div>
      ))}
    </div>
  )
}
