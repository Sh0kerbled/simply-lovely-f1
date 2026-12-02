import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { f1, type F1Lap } from '../api'
import { Footer, Header } from '../components/Layout'
import { Pick } from '../components/Pick'
import { KIND, teamColor } from '../data/kinds'
import { useLoad, useReducedMotion } from '../hooks'
import { useLang, useT } from '../i18n'
import { CardBody, PLOT_LEFT, reading } from '../telemetry/Cards'
import { CARD_TYPES, clone, COLS, DEF, findFree, fromPreset, GAP, isValid, MAX_H, MIN, nudge, ROW_H, settle, type CardType, type Item, type Preset } from '../telemetry/layout'
import { fmtLap, makeDemo, type Demo } from '../telemetry/model'
import { fromApi } from '../telemetry/real'
import { telT } from '../telemetry/strings'

const KEY = 'slf1.telemetry.layout.v1'
const css = `.page-tel .ht{font-size:84px}@media (max-width:820px){.page-tel .ht{font-size:36px!important}}`
const DIST: Partial<Record<CardType, true>> = { speed: true, inputs: true, gear: true, delta: true }
const ICONS: Record<CardType, string> = {
  speed: 'M1 9 L5 3 L8 8 L12 2 L17 6', inputs: 'M1 3 H7 V9 H11 V3 H17', gear: 'M1 10 H5 V7 H9 V4 H13 V2 H17', delta: 'M1 6 H17 M1 6 Q5 1 9 6 T17 6',
  map: 'M3 9 L4 3 Q5 1 8 2 L15 3 Q17 4 16 7 L14 10 Q12 11 9 10 Z', sectors: 'M1 2 H17 M1 6 H17 M1 10 H17', laps: 'M1 8 L4 7 L7 7.5 L10 2 L12 6 L17 5',
  tyres: 'M1 3 H8 M10 3 H17 M1 9 H11 M13 9 H17', kpi: 'M2 10 V6 M7 10 V3 M12 10 V5 M16 10 V1',
}
const ACTS: [number, number, number, number][] = [[-1, 0, 0, 0], [1, 0, 0, 0], [0, -1, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 1, 0], [0, 0, 0, -1], [0, 0, 0, 1]]
const Grip = <svg aria-hidden="true" width="12" height="16" viewBox="0 0 12 16"><g fill="currentColor"><circle cx="3" cy="3" r="1.4" /><circle cx="9" cy="3" r="1.4" /><circle cx="3" cy="8" r="1.4" /><circle cx="9" cy="8" r="1.4" /><circle cx="3" cy="13" r="1.4" /><circle cx="9" cy="13" r="1.4" /></g></svg>

/** Что сейчас тянут: move — карточку, resize — угол, add — чип из полосы «Добавить». */
type Drag =
  | { mode: 'move'; id: CardType; px: number; py: number }
  | { mode: 'resize'; id: CardType; pw: number; ph: number }
  | { mode: 'add'; id: CardType; gx: number; gy: number; over: boolean }
type Session = { mode: Drag['mode']; id: CardType; base: Item[]; sx: number; sy: number; offX?: number; offY?: number; w0?: number; h0?: number; w?: number; h?: number; moved?: boolean }

function loadLayout(): Item[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (isValid(v)) return v } catch { /* ignore */ }
  return fromPreset('quali')
}

export default function Telemetry() {
  const L = useT(telT)
  const reduce = useReducedMotion()
  const { lang } = useLang()
  const li = lang === 'en' ? 2 : lang === 'kz' ? 1 : 0
  const demo = useMemo(makeDemo, [])

  // ---- выбор: сезон → Гран-при → сессия с телеметрией → два пилота и круги (0 = лучший) ----
  const qs = new URLSearchParams(window.location.search)
  const [sid, setSid] = useState<number | null>(() => Number(qs.get('s')) || null)
  const [year, setYear] = useState<number | undefined>()
  const [dr, setDr] = useState<[string, string]>([qs.get('a') ?? '', qs.get('b') ?? ''])
  const [lp, setLp] = useState<[number, number]>([0, 0])
  const years = useLoad(f1.years, [])
  const ses = useLoad(() => (sid ? f1.session(sid) : Promise.resolve(null)), [sid])
  const yr = year ?? ses.data?.event.year ?? (sid ? undefined : years.data?.telemetry[0]) // последний год с телеметрией
  const fetchable = yr != null || (!!years.data && (!sid || ses.error))
  const cal = useLoad(() => (fetchable ? f1.calendar(yr) : Promise.resolve(null)), [yr, fetchable])
  const events = (cal.data?.events ?? []).filter((e) => e.sessions.some((s) => s.telemetry && s.loaded))
  const telSessions = (e?: (typeof events)[number]) => (e?.sessions ?? []).filter((s) => s.telemetry && s.loaded)
  const bestOf = (e?: (typeof events)[number]) => { const t = telSessions(e); return (t.find((s) => s.kind === 'R') ?? t[t.length - 1])?.id ?? null }
  const kindName = (k: string, fallback: string) => KIND[k]?.[li] ?? fallback

  useEffect(() => { // сессия не выбрана → последний этап года, где есть телеметрия
    if (!sid && cal.data && cal.data.year === yr) { const id = bestOf(events[events.length - 1]); if (id) setSid(id) }
  }, [sid, cal.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const res = ses.data?.results ?? []
  const [da, db] = dr
  useEffect(() => { // пилоты по умолчанию: победитель и ближайший из другой команды (у напарников цвета одинаковые)
    if (!res.length || (res.some((r) => r.abbr === da) && res.some((r) => r.abbr === db) && da !== db)) return
    const other = res.find((r) => r.color !== res[0].color) ?? res[1] ?? res[0]
    setDr([res[0].abbr, other.abbr]); setLp([0, 0])
  }, [ses.data]) // eslint-disable-line react-hooks/exhaustive-deps
  const ready = sid != null && !!ses.data && res.some((r) => r.abbr === da) && res.some((r) => r.abbr === db)

  const lapsA = useLoad(() => (ready ? f1.laps(sid!, da) : Promise.resolve(null)), [sid, da, ready])
  const lapsB = useLoad(() => (ready ? f1.laps(sid!, db) : Promise.resolve(null)), [sid, db, ready])
  const telA = useLoad(() => (ready ? f1.telemetry(sid!, da, lp[0] || undefined) : Promise.resolve(null)), [sid, da, lp[0], ready])
  const telB = useLoad(() => (ready ? f1.telemetry(sid!, db, lp[1] || undefined) : Promise.resolve(null)), [sid, db, lp[1], ready])
  const busy = years.loading || ses.loading || cal.loading || (ready && (lapsA.loading || lapsB.loading || telA.loading || telB.loading))

  const real = useMemo<Demo | null>(() => {
    if (!telA.data || !telB.data || !lapsA.data || !lapsB.data) return null
    const pilot = (abbr: string) => { const r = res.find((x) => x.abbr === abbr)!; return { code: abbr, color: teamColor(r.color), team: r.team } }
    const n = Math.max(0, ...lapsA.data.laps.map((l) => l.n), ...lapsB.data.laps.map((l) => l.n))
    return fromApi({ pilot: pilot(da), tel: telA.data, laps: lapsA.data.laps }, { pilot: pilot(db), tel: telB.data, laps: lapsB.data.laps }, n)
  }, [telA.data, telB.data, lapsA.data, lapsB.data]) // eslint-disable-line react-hooks/exhaustive-deps
  const lastReal = useRef<Demo | null>(null)
  if (real) lastReal.current = real
  const D = real ?? (busy ? lastReal.current : null) ?? demo // пока грузится новый выбор, доска не мигает демо-моделью
  const isDemo = D === demo
  const note = busy ? L.loading : ses.error || cal.error || lapsA.error || lapsB.error ? L.failed : !events.length && cal.data ? L.empty : ready && !real ? L.noTel : '' // 404 телеметрии = у пилота её нет

  const go = (id: number | null, a = da, b = db) => { setSid(id); if (id) window.history.replaceState(null, '', `?s=${id}${a && b ? `&a=${a}&b=${b}` : ''}`) }
  const lapOptions = (laps?: F1Lap[]): [number, string][] => [[0, L.best], ...(laps ?? []).filter((l) => l.telemetry).map((l): [number, string] => [l.n, `${l.n}${l.t ? ' · ' + fmtLap(l.t / 1000) : ''}`])]
  const cur = events.find((e) => e.round === ses.data?.event.round)
  const driverOptions = res.map((r): [string, string] => [r.abbr, `${r.abbr} · ${r.name}`])
  const [layout, setLayout] = useState<Item[]>(loadLayout)
  const [preview, setPreview] = useState<Item[] | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [W, setW] = useState(1360)
  const [preset, setPreset] = useState<Preset>('quali')
  const [live, setLive] = useState('')
  const [menu, setMenu] = useState<CardType | null>(null)
  const [hk, setHk] = useState<number | null>(null)

  const gridEl = useRef<HTMLDivElement>(null)
  const sess = useRef<Session | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const previewRef = useRef<Item[] | null>(null)
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const raf = useRef(0)

  useEffect(() => {
    const el = gridEl.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 1360))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const mobile = W < 640
  const colW = (W - GAP * (COLS - 1)) / COLS, cx = colW + GAP, cy = ROW_H + GAP

  const setD = (d: Drag | null, p: Item[] | null) => { dragRef.current = d; previewRef.current = p; setDrag(d); setPreview(p) }
  const describe = (i: Item) => `${L.names[i.id][0]}: ${L.col} ${i.x + 1}, ${L.row} ${i.y + 1}, ${i.w}×${i.h}`
  const commit = useCallback((next: Item[], msg = '') => {
    const l = settle(clone(next), null)
    try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* ignore */ }
    setLayout(l); setD(null, null); setLive(msg)
  }, [])

  const addFree = (id: CardType) => {
    if (layoutRef.current.some((i) => i.id === id)) return
    const [w, h] = DEF[id], items = clone(layoutRef.current), c = findFree(items, id, w, h)
    commit([...items, c], describe(c))
  }

  // ---- pointer drag / resize / add ----
  const drive = (x: number, y: number) => {
    const d = sess.current, el = gridEl.current
    if (!d || !el) return
    const r = el.getBoundingClientRect()
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
    const items = clone(d.base)
    if (d.mode === 'move') {
      const it = d.base.find((i) => i.id === d.id)!
      const px = clamp(x - r.left - d.offX!, -20, r.width - (it.w * cx - GAP) + 20), py = Math.max(-20, y - r.top - d.offY!)
      const m = items.find((i) => i.id === d.id)!
      m.x = clamp(Math.round(px / cx), 0, COLS - m.w); m.y = Math.max(0, Math.round(py / cy))
      setD({ mode: 'move', id: d.id, px, py }, settle(settle(items, d.id), null))
    } else if (d.mode === 'resize') {
      const it = d.base.find((i) => i.id === d.id)!, mn = MIN[d.id]
      const pw = clamp(d.w0! + x - d.sx, mn[0] * cx - GAP, (COLS - it.x) * cx - GAP), ph = clamp(d.h0! + y - d.sy, mn[1] * cy - GAP, MAX_H * cy - GAP)
      const m = items.find((i) => i.id === d.id)!
      m.w = clamp(Math.round((pw + GAP) / cx), mn[0], COLS - m.x); m.h = clamp(Math.round((ph + GAP) / cy), mn[1], MAX_H)
      setD({ mode: 'resize', id: d.id, pw, ph }, settle(settle(items, d.id), null))
    } else {
      if (Math.abs(x - d.sx) + Math.abs(y - d.sy) > 5) d.moved = true
      const over = x > r.left - 40 && x < r.right + 40 && y > r.top - 60 && y < r.bottom + 160
      const gx = x - r.left - 24, gy = y - r.top - 18
      if (!over || !d.moved) { setD({ mode: 'add', id: d.id, gx, gy, over: false }, clone(d.base)); return }
      items.push({ id: d.id, w: d.w!, h: d.h!, x: clamp(Math.round(gx / cx), 0, COLS - d.w!), y: Math.max(0, Math.round(gy / cy)) })
      setD({ mode: 'add', id: d.id, gx, gy, over: true }, settle(settle(items, d.id), null))
    }
  }
  const onMove = (e: PointerEvent) => { const { clientX: x, clientY: y } = e; cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => drive(x, y)) }
  const onUp = () => {
    const d = sess.current
    unbind(); sess.current = null
    if (!d) return
    if (d.mode === 'add') {
      if (!d.moved) { setD(null, null); addFree(d.id); return }
      if (!dragRef.current || dragRef.current.mode !== 'add' || !dragRef.current.over) { setD(null, null); return }
    }
    const pv = previewRef.current ?? layoutRef.current, it = pv.find((i) => i.id === d.id)
    commit(pv, it ? describe(it) : '')
  }
  // обработчики стабильны через ref, чтобы removeEventListener снял ровно то, что повесили
  const h = useRef({ onMove, onUp })
  h.current = { onMove, onUp }
  const stable = useRef({ move: (e: PointerEvent) => h.current.onMove(e), up: () => h.current.onUp() }).current
  const bind = () => { window.addEventListener('pointermove', stable.move); window.addEventListener('pointerup', stable.up); window.addEventListener('pointercancel', stable.up) }
  function unbind() { window.removeEventListener('pointermove', stable.move); window.removeEventListener('pointerup', stable.up); window.removeEventListener('pointercancel', stable.up); cancelAnimationFrame(raf.current) }
  useEffect(() => () => unbind(), []) // снять слушатели, если ушли со страницы посреди перетаскивания

  const startMove = (id: CardType, e: RPointerEvent) => {
    if (mobile || e.button > 0 || !gridEl.current) return
    e.preventDefault()
    const it = layout.find((i) => i.id === id)!, r = gridEl.current.getBoundingClientRect()
    sess.current = { mode: 'move', id, offX: e.clientX - r.left - it.x * cx, offY: e.clientY - r.top - it.y * cy, base: clone(layout), sx: e.clientX, sy: e.clientY }
    setD({ mode: 'move', id, px: it.x * cx, py: it.y * cy }, clone(layout)); setMenu(null); setHk(null)
    bind()
  }
  const startResize = (id: CardType, e: RPointerEvent) => {
    if (mobile || e.button > 0) return
    e.preventDefault(); e.stopPropagation()
    const it = layout.find((i) => i.id === id)!
    sess.current = { mode: 'resize', id, sx: e.clientX, sy: e.clientY, w0: it.w * cx - GAP, h0: it.h * cy - GAP, base: clone(layout) }
    setD({ mode: 'resize', id, pw: it.w * cx - GAP, ph: it.h * cy - GAP }, clone(layout)); setMenu(null); setHk(null)
    bind()
  }
  const startAdd = (id: CardType, e: RPointerEvent) => {
    if (layout.some((i) => i.id === id) || e.button > 0) return
    if (mobile) { addFree(id); return }
    e.preventDefault()
    const [w, h] = DEF[id]
    sess.current = { mode: 'add', id, w, h, sx: e.clientX, sy: e.clientY, moved: false, base: clone(layout) }
    setD({ mode: 'add', id, gx: -9999, gy: -9999, over: false }, clone(layout)); setMenu(null)
    bind()
  }

  const doNudge = (id: CardType, v: [number, number, number, number]) => {
    const next = nudge(layout, id, ...v)
    commit(next, describe(next.find((i) => i.id === id)!))
  }
  const keyFor = (id: CardType) => (e: KeyboardEvent) => {
    const s = e.shiftKey
    const map: Record<string, [number, number, number, number]> = {
      ArrowLeft: s ? [0, 0, -1, 0] : [-1, 0, 0, 0], ArrowRight: s ? [0, 0, 1, 0] : [1, 0, 0, 0],
      ArrowUp: s ? [0, 0, 0, -1] : [0, -1, 0, 0], ArrowDown: s ? [0, 0, 0, 1] : [0, 1, 0, 0],
    }
    if (!map[e.key]) return
    e.preventDefault(); doNudge(id, map[e.key])
  }

  // ---- render ----
  let items = preview ?? layout
  if (mobile) { // одна колонка, порядок — сверху вниз, слева направо
    let y = 0
    items = clone(items).sort((a, b) => a.y - b.y || a.x - b.x).map((i) => { const o = { ...i, x: 0, w: COLS, y }; y += i.h; return o })
  }
  const rows = Math.max(6, items.reduce((m, i) => Math.max(m, i.y + i.h), 0) + (drag ? 2 : 0))
  const px = (n: number) => n.toFixed(1) + 'px'
  const anim = reduce ? 'none' : 'transform .32s var(--ease),width .32s var(--ease),height .32s var(--ease),box-shadow .25s'
  const ph = drag && (drag.mode !== 'add' || drag.over) ? items.find((i) => i.id === drag.id) : undefined

  return (
    <div className="page-tel" style={{ userSelect: drag ? 'none' : 'auto' }}>
      <style>{css}</style>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '56px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '28px 48px' }}>
          <div>
            <div className="r1 kicker">{isDemo || !ses.data ? L.session : `${ses.data.event.name} ${ses.data.event.year} · ${kindName(ses.data.kind, ses.data.label)}`}</div>
            <h1 className="ht w r2" style={{ margin: '18px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{L.title}</h1>
          </div>
          <div className="r2" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            {[[D.pa.code, D.pa.team, D.pa.color, undefined], [D.pb.code, D.pb.team, D.pb.color, '6 4']].map(([code, team, c, dash], i) => (
              <span key={code} style={{ display: 'contents' }}>
                {i === 1 && <span className="w" style={{ fontWeight: 500, fontSize: 13, color: 'var(--text3)' }}>VS</span>}
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, height: 52, padding: '0 16px', border: '1px solid var(--line2)' }}>
                  <svg aria-hidden="true" width="26" height="4"><line x1="0" y1="2" x2="26" y2="2" stroke={c} strokeWidth="3" strokeDasharray={dash} /></svg>
                  <span><span className="w" style={{ display: 'block', fontWeight: 600, fontSize: 16, lineHeight: 1.1 }}>{code}</span><span style={{ display: 'block', fontSize: 12, color: 'var(--text3)' }}>{team}</span></span>
                </span>
              </span>
            ))}
          </div>
        </section>

        <div className="picks" style={{ marginTop: 32 }}>
          <Pick label={L.pick[0]} value={yr ?? ''} onChange={(v) => { setYear(Number(v)); setSid(null); setDr(['', '']); setLp([0, 0]) }} options={(years.data?.telemetry ?? (yr ? [yr] : [])).map((y) => [y, String(y)])} />
          <Pick label={L.pick[1]} value={ses.data?.event.round ?? ''} disabled={!events.length}
            onChange={(v) => { setLp([0, 0]); go(bestOf(events.find((e) => e.round === Number(v)))) }} options={events.map((e) => [e.round, `${e.round}. ${e.name}`])} />
          <Pick label={L.pick[2]} value={sid ?? ''} onChange={(v) => { setLp([0, 0]); go(Number(v)) }} options={telSessions(cur).map((x) => [x.id, kindName(x.kind, x.label)])} />
          <Pick label={L.pick[3]} value={da} onChange={(v) => { setDr([v, db]); setLp([0, lp[1]]); go(sid, v, db) }} options={driverOptions} disabled={!ready} />
          <Pick label={L.lapOf} value={lp[0]} onChange={(v) => setLp([Number(v), lp[1]])} options={lapOptions(lapsA.data?.laps)} disabled={!ready} />
          <Pick label={L.pick[4]} value={db} onChange={(v) => { setDr([da, v]); setLp([lp[0], 0]); go(sid, da, v) }} options={driverOptions} disabled={!ready} />
          <Pick label={L.lapOf} value={lp[1]} onChange={(v) => setLp([lp[0], Number(v)])} options={lapOptions(lapsB.data?.laps)} disabled={!ready} />
        </div>
        <p role="status" aria-live="polite" style={{ margin: note ? '16px 0 0' : 0, minHeight: note ? undefined : 0, fontSize: 13, color: 'var(--text3)' }}>{note}</p>

        {/* панель: пресеты, сброс, подсказка */}
        <section style={{ marginTop: 36, padding: '16px 0', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 28px' }}>
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>{L.layout}</span>
          <div role="group" aria-label={L.layout} style={{ display: 'flex', gap: 22 }}>
            {(['quali', 'race'] as const).map((k, i) => {
              const on = preset === k
              return (
                <button key={k} onClick={() => { setPreset(k); commit(fromPreset(k), L.layout + ': ' + L.presets[i]) }} aria-pressed={on} style={{ position: 'relative', height: 40, padding: 0, border: 0, background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: '500 14px var(--font)', cursor: 'pointer' }}>
                  {L.presets[i]}<span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 6, height: 1, background: 'var(--accent)', transform: `scaleX(${on ? 1 : 0})`, transformOrigin: 'left', transition: 'transform .35s var(--ease)' }} />
                </button>
              )
            })}
          </div>
          <button className="ib" onClick={() => commit(fromPreset(preset), L.reset)} style={{ height: 40, padding: '0 14px', border: '1px solid var(--line2)', background: 'transparent', color: 'var(--text2)', font: '500 13px var(--font)', cursor: 'pointer' }}>{L.reset}</button>
          <span className="hs" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text3)' }}>{Grip}{L.hint}</span>
        </section>

        {/* полоса «Добавить карточку»: тянуть на доску или кликнуть */}
        <section className="lb" aria-label={L.add} style={{ padding: '16px 0 24px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text3)', marginRight: 8 }}>{L.add}</span>
          {CARD_TYPES.map((t) => {
            const on = layout.some((i) => i.id === t)
            return (
              <button key={t} className="chip" onPointerDown={(e) => startAdd(t, e)} onClick={(e) => { if (e.detail === 0 && !on) addFree(t) }} aria-disabled={on}
                aria-label={L.add + ': ' + L.names[t][0] + (on ? ` (${L.onBoard})` : '')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 40, padding: '0 16px', border: '1px solid var(--line2)', background: on ? 'transparent' : 'var(--panel)', color: on ? 'var(--text3)' : 'var(--text2)', font: '500 13px var(--font)', cursor: on ? 'default' : 'grab', touchAction: 'none' }}>
                <svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12"><path d={ICONS[t]} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {L.names[t][0]}<span style={{ fontSize: 12, color: 'var(--text3)' }}>{on ? '· ' + L.onBoard : ''}</span>
              </button>
            )
          })}
        </section>

        {/* доска */}
        <div ref={gridEl} style={{ position: 'relative', height: px(rows * cy), transition: 'height .3s var(--ease)',
          backgroundImage: drag ? `linear-gradient(90deg,rgba(242,242,240,.035) ${px(colW)},transparent ${px(colW)}),linear-gradient(180deg,rgba(242,242,240,.035) ${ROW_H}px,transparent ${ROW_H}px)` : 'none',
          backgroundSize: `${px(cx)} ${px(cy)}` }}>
          {ph && <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: px(ph.w * cx - GAP), height: px(ph.h * cy - GAP), transform: `translate(${px(ph.x * cx)},${px(ph.y * cy)})`, border: '1.5px dashed #E10600', borderRadius: 'var(--r-card)', background: 'rgba(225,6,0,.05)', transition: 'transform .18s var(--ease),width .18s,height .18s' }} />}

          {CARD_TYPES.filter((t) => items.some((i) => i.id === t)).map((id) => {
            const it = items.find((i) => i.id === id)!
            const isD = !!drag && drag.id === id && drag.mode !== 'add'
            let x = it.x * cx, y = it.y * cy, w = it.w * cx - GAP, hgt = it.h * cy - GAP
            if (isD && drag.mode === 'move') { x = drag.px; y = drag.py }
            if (isD && drag.mode === 'resize') { w = drag.pw; hgt = drag.ph }
            const name = L.names[id][0]
            return (
              <section key={id} className="card pop" aria-label={name} style={{ position: 'absolute', left: 0, top: 0, width: px(w), height: px(hgt),
                transform: `translate(${px(x)},${px(y)}) scale(${isD && drag.mode === 'move' && !reduce ? 1.015 : 1})`, transition: isD ? 'box-shadow .25s' : anim,
                zIndex: isD ? 30 : 1, boxShadow: isD ? '0 40px 80px -24px rgba(0,0,0,.95)' : 'none', background: 'var(--panel)', border: `1px solid ${isD ? '#E10600' : 'var(--line)'}`, borderRadius: 'var(--r-card)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <header style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 6px 0 4px', borderBottom: '1px solid #18181B' }}>
                  <button onPointerDown={(e) => startMove(id, e)} onKeyDown={keyFor(id)} aria-label={`${L.grip}: ${name}. ${L.gripHelp}`} style={{ width: 36, height: 36, border: 0, background: 'transparent', color: 'var(--text3)', cursor: drag ? 'grabbing' : 'grab', touchAction: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{Grip}</button>
                  <span className="w" style={{ fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                  <span className="hs" style={{ fontSize: 12, color: 'var(--text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{L.names[id][1]}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text2)', whiteSpace: 'nowrap' }}>{DIST[id] ? reading(id, D, hk, L) : ''}</span>
                  <button className="ib" onClick={() => setMenu(menu === id ? null : id)} aria-expanded={menu === id} aria-label={`${L.menu}: ${name}`} style={{ width: 32, height: 32, border: 0, background: 'transparent', color: 'var(--text3)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>···</button>
                  <button className="ib" onClick={() => commit(layout.filter((i) => i.id !== id), `${L.remove}: ${name}`)} aria-label={`${L.remove}: ${name}`} style={{ width: 32, height: 32, border: 0, background: 'transparent', color: 'var(--text3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" /></svg>
                  </button>
                </header>
                {menu === id && (
                  <div role="group" aria-label={`${L.menu}: ${name}`} style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', gap: 4, padding: 8, borderBottom: '1px solid #18181B', background: '#121316' }}>
                    {L.acts.map(([label, aria], i) => <button key={i} className="ib" onClick={() => doNudge(id, ACTS[i])} aria-label={aria} style={{ minWidth: 36, height: 32, padding: '0 8px', border: '1px solid var(--line2)', background: 'transparent', color: 'var(--text2)', font: '500 12px var(--font)', cursor: 'pointer' }}>{label}</button>)}
                  </div>
                )}
                <div style={{ position: 'relative', flex: 1, minHeight: 0 }}
                  onPointerMove={(e) => {
                    if (drag || !DIST[id]) return
                    const r = e.currentTarget.getBoundingClientRect(), left = PLOT_LEFT[id] ?? 52
                    const k = Math.max(0, Math.min(D.N - 1, Math.round(((e.clientX - r.left - left) / Math.max(1, r.width - left - 14)) * (D.N - 1))))
                    if (k !== hk) setHk(k)
                  }}
                  onPointerLeave={() => hk != null && setHk(null)}>
                  <CardBody id={id} D={D} hk={DIST[id] || id === 'map' ? hk : null} L={L} />
                </div>
                <button className="rz" onPointerDown={(e) => startResize(id, e)} aria-label={`${L.rsA}: ${name}`} tabIndex={-1} style={{ position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, border: 0, background: 'transparent', cursor: 'nwse-resize', touchAction: 'none', padding: 0 }}>
                  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28"><path d="M24 12L12 24M24 18L18 24" stroke="#8E8E8A" strokeWidth="1.5" strokeLinecap="round" /></svg>
                </button>
              </section>
            )
          })}

          {drag?.mode === 'add' && drag.gx > -9000 && (
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: px(Math.min(DEF[drag.id][0] * cx - GAP, 360)), height: px(Math.min(DEF[drag.id][1] * cy - GAP, 200)), transform: `translate(${px(drag.gx)},${px(drag.gy)})`, zIndex: 40, background: '#141518', border: '1px solid #E10600', borderRadius: 'var(--r-card)', boxShadow: '0 30px 60px -20px rgba(0,0,0,.9)', opacity: 0.92, display: 'flex', alignItems: 'flex-start', padding: '14px 16px', pointerEvents: 'none' }}>
              <span className="w" style={{ fontWeight: 500, fontSize: 13 }}>{L.names[drag.id][0]}</span>
            </div>
          )}
        </div>
        <p role="status" aria-live="polite" className="sr-only">{live}</p>
        {isDemo && <p style={{ margin: '28px 0 0', fontSize: 12, color: 'var(--text3)' }}>{L.demo}</p>}
      </main>
      <Footer wide short />
    </div>
  )
}
