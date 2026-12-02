/* Общие куски админки: иконки, переключатель, шторка, форматирование. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { OrderStatus } from '../api'

export function Ico({ d, size = 16, sw = 1.5 }: { d: string; size?: number; sw?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
}

export const Spin = () => <svg className="spin" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-9-9" /></svg>

export function Switch({ on, label, onClick, disabled }: { on: boolean; label?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} disabled={disabled} className={'sw' + (on ? ' on' : '')}>
      <span />
    </button>
  )
}

/** Шторка справа. Esc и клик по фону закрывают, фокус возвращается туда, откуда открыли. */
export function Drawer({ kicker, title, onClose, children }: { kicker: string; title: string; onClose: () => void; children: ReactNode }) {
  const back = useRef(document.activeElement as HTMLElement | null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', esc)
    const el = back.current
    return () => { window.removeEventListener('keydown', esc); el?.focus?.() }
  }, [])
  // портал в body: у раздела есть анимация transform, а она ломает position: fixed у потомков
  return createPortal(<>
    <div className="ov" onClick={onClose} />
    <aside role="dialog" aria-modal="true" aria-label={title} className="dw dr">
      <div className="dw-head">
        <span><span className="label" style={{ display: 'block' }}>{kicker}</span><span className="w dw-title">{title}</span></span>
        <button autoFocus onClick={onClose} aria-label="Закрыть" className="aib dw-x"><Ico d="M6 6l12 12M18 6L6 18" /></button>
      </div>
      {children}
    </aside>
  </>, document.body)
}

export const Portal = ({ children }: { children: ReactNode }) => createPortal(children, document.body)

export const STATUS: Record<OrderStatus, [string, string]> = {
  created: ['Создан', '#B5B5B1'],
  processing: ['В обработке', '#E0A84B'],
  shipped: ['Отправлен', '#5B8DEF'],
  delivered: ['Доставлен', '#39D98A'],
  cancelled: ['Отменён', '#E5484D'],
}
export const StatusDot = ({ s }: { s: OrderStatus }) => <span className="sdot"><span style={{ background: STATUS[s][1] }} />{STATUS[s][0]}</span>

export const CATS: Record<string, string> = { cap: 'Кепки', tee: 'Футболки', polo: 'Поло', hoodie: 'Худи', jacket: 'Куртки', acc: 'Аксессуары' }

const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
export const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
export const num = (n: number) => n.toLocaleString('ru-RU').replace(/\s/g, ' ')
export const kzt = (n: number) => num(n) + ' ₸'
/** «2 дек» — для дат вида 2026-12-02 (без часового пояса) */
export const dayLabel = (iso: string) => { const [, m, d] = iso.split('-').map(Number); return d + ' ' + MON[m - 1] }
/** «2 дек, 14:05» — для отметок времени, в поясе браузера */
export const stamp = (iso: string) => { const d = new Date(iso); return d.getDate() + ' ' + MON[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }
export const plural = (n: number, f: [string, string, string]) => { const a = n % 100, b = n % 10; return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2] }

export type Toast = (t: string, undo?: () => void) => void
export interface SectionProps { toast: Toast; refresh: () => void }

export function Head({ kicker, title, action }: { kicker: string; title: string; action?: ReactNode }) {
  return (
    <header className="adm-head">
      <div><div className="label" style={{ fontSize: 13 }}>{kicker}</div><h1 className="w">{title}</h1></div>
      {action}
    </header>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [err, setErr] = useState(false)
  const run = useCallback(() => { setErr(false); load().then(setData).catch(() => setErr(true)) }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(run, [run])
  return { data, setData, err, reload: run }
}

export const LoadError = ({ retry }: { retry: () => void }) => (
  <div role="alert" className="al-err" style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
    Не удалось загрузить данные. <button className="btn-sm" onClick={retry}>Повторить</button>
  </div>
)

