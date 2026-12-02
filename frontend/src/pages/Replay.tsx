import { useEffect, useMemo, useRef, useState } from 'react'
import { Footer, Header } from '../components/Layout'
import { TEAMS } from '../data/season2026'
import { p2, useReducedMotion } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'
import { trackPoints } from '../telemetry/model'
import { CARS, EVENTS, LAP_S, LAPS, standings } from '../telemetry/replay'

const T: Dict<{
  kicker: string; title: string; gp: string; other: string; player: string; lap: string; time: string; running: string; flag: string; tower: string; mapA: string
  pos: string; gap: string; final: string; pick: string; leader: string; out: string; lapD: (n: number) => string; sec: string
  seekA: string; speedA: string; play: string; pause: string; events: string; eventsS: string; start: string; finish: string; dnf: (n: string) => string; note: string
}> = {
  ru: { kicker: 'Раунд 22 · 29 ноября 2026', title: 'Повтор гонки', gp: 'Гран-при Катара', other: 'Другие гонки', player: 'Проигрыватель повтора',
    lap: 'Круг', time: 'Время', running: 'В гонке', flag: 'Финиш', tower: 'Позиции', mapA: 'Схема трассы с позициями болидов',
    pos: 'Позиция', gap: 'Отставание', final: 'Итог', pick: 'Выберите пилота в таблице, чтобы следить за ним', leader: 'Лидер', out: 'Сход',
    lapD: (n) => '+' + n + (n === 1 ? ' круг' : ' круга'), sec: ' с', seekA: 'Перемотка по кругам', speedA: 'Скорость повтора', play: 'Запустить', pause: 'Пауза',
    events: 'События гонки', eventsS: 'Нажмите на событие, чтобы перемотать повтор к нему', start: 'Старт гонки', finish: 'Финиш — победа Кими Антонелли', dnf: (n) => 'Сход: ' + n,
    note: 'Порядок и отставания на финише — официальный протокол. Позиции по ходу гонки смоделированы на условной трассе; после загрузки сессии из FastF1 здесь будут реальные координаты.' },
  kz: { kicker: '22-раунд · 29 қараша 2026', title: 'Жарыс қайталауы', gp: 'Катар Гран-приі', other: 'Басқа жарыстар', player: 'Қайталау ойнатқышы',
    lap: 'Айналым', time: 'Уақыт', running: 'Жарыста', flag: 'Мәре', tower: 'Позициялар', mapA: 'Болидтер позициясы бар трасса сызбасы',
    pos: 'Позиция', gap: 'Артта қалу', final: 'Қорытынды', pick: 'Бақылау үшін кестеден пилотты таңдаңыз', leader: 'Көшбасшы', out: 'Шықты',
    lapD: (n) => '+' + n + ' айналым', sec: ' с', seekA: 'Айналымдар бойынша айналдыру', speedA: 'Қайталау жылдамдығы', play: 'Іске қосу', pause: 'Кідірту',
    events: 'Жарыс оқиғалары', eventsS: 'Қайталауды оқиғаға айналдыру үшін басыңыз', start: 'Жарыс басталды', finish: 'Мәре — Кими Антонелли жеңді', dnf: (n) => 'Шықты: ' + n,
    note: 'Мәредегі тәртіп пен артта қалу — ресми хаттама. Жарыс барысындағы позициялар шартты трассада модельденген; FastF1-ден сессия жүктелгеннен кейін нақты координаттар болады.' },
  en: { kicker: 'Round 22 · 29 November 2026', title: 'Race replay', gp: 'Qatar Grand Prix', other: 'Other races', player: 'Replay player',
    lap: 'Lap', time: 'Time', running: 'Running', flag: 'Chequered flag', tower: 'Positions', mapA: 'Track map with car positions',
    pos: 'Position', gap: 'Gap', final: 'Result', pick: 'Pick a driver in the table to follow them', leader: 'Leader', out: 'DNF',
    lapD: (n) => '+' + n + (n === 1 ? ' lap' : ' laps'), sec: 's', seekA: 'Scrub through laps', speedA: 'Replay speed', play: 'Play', pause: 'Pause',
    events: 'Race events', eventsS: 'Click an event to jump the replay to it', start: 'Lights out', finish: 'Finish — Kimi Antonelli wins', dnf: (n) => 'Retired: ' + n,
    note: 'Finishing order and gaps follow the official classification. In-race positions are modelled on a stand-in track; once the session is loaded from FastF1 this shows real coordinates.' },
}

const N = 400
const S = trackPoints(N)
const TRACK = S.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + 'Z'
const SF = (() => { // линия старта поперёк трассы
  const a = S[0], b = S[2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(ang) * 14, s = Math.sin(ang) * 14
  return { x1: a[0] + c, y1: a[1] + s, x2: a[0] - c, y2: a[1] - s }
})()
const at = (p: number) => { const q = (((p % 1) + 1) % 1) * N, k = Math.floor(q), f = q - k, a = S[k % N], b = S[(k + 1) % N]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] }
const pct = (v: number, m: number) => ((v / m) * 100).toFixed(2) + '%'
const SPEEDS = [10, 30, 60]
const dt = { fontSize: 12, color: 'var(--text3)' } as const

export default function Replay() {
  const L = useT(T)
  const en = useLang().lang === 'en' ? 1 : 0
  const reduce = useReducedMotion()
  const [lap, setLap] = useState(reduce ? 1 : 0)
  const [playing, setPlaying] = useState(!reduce)
  const [speed, setSpeed] = useState(30)
  const [focus, setFocus] = useState(0)
  const speedRef = useRef(speed)
  speedRef.current = speed

  useEffect(() => {
    if (!playing) return
    let last = Date.now()
    const id = setInterval(() => {
      const now = Date.now(), d = (now - last) / 1000
      last = now
      setLap((l) => {
        const next = Math.min(LAPS, l + (d * speedRef.current) / LAP_S)
        if (next >= LAPS) setPlaying(false)
        return next
      })
    }, 50)
    return () => clearInterval(id)
  }, [playing])

  const order = useMemo(() => standings(lap), [lap])
  const leadP = order[0].p
  const posOf = new Map(order.map((o, k) => [o.i, k] as const))
  const gapOf = (o: (typeof order)[number], k: number) => {
    if (o.out) return L.out
    if (k === 0) return L.leader
    const g = leadP - o.p
    return g >= 1 ? L.lapD(Math.floor(g)) : '+' + (g * LAP_S).toFixed(1) + L.sec
  }

  const fo = order.find((o) => o.i === focus)!, fk = posOf.get(focus)!, fc = CARS[focus], ft = TEAMS[fc.row.team], fxy = at(fo.p)
  const secs = Math.floor(lap * LAP_S)
  const clock = Math.floor(secs / 3600) + ':' + p2(Math.floor((secs % 3600) / 60)) + ':' + p2(secs % 60)
  const running = order.filter((o) => !o.out).length
  const evText = (e: (typeof EVENTS)[number]) => e.kind === 'start' ? L.start : e.kind === 'finish' ? L.finish : L.dnf(e.car.row.first[en] + ' ' + e.car.row.last[en])
  const evColor = (e: (typeof EVENTS)[number]) => e.kind === 'start' ? 'var(--text)' : e.kind === 'finish' ? 'var(--best)' : TEAMS[e.car.row.team].color
  const toggle = () => { if (lap >= LAPS) setLap(0); setPlaying(!playing) }

  return (
    <div>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '64px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '24px 48px' }}>
          <div>
            <div className="r1 kicker">{L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '16px 0 0', fontWeight: 600, fontSize: 88, lineHeight: 0.95, letterSpacing: '-.035em' }}>{L.title}</h1>
            <p className="r2" style={{ margin: '16px 0 0', color: 'var(--text2)' }}>{L.gp} · Lusail International Circuit</p>
          </div>
          <Link className="u r2" href="/calendar" style={{ fontSize: 14, fontWeight: 500 }}>{L.other} →</Link>
        </section>

        <section aria-label={L.player} className="r2" style={{ marginTop: 48, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-block)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 32px', padding: '16px 24px', borderBottom: '1px solid var(--line)', fontSize: 13, color: 'var(--text2)' }}>
            <span>{L.lap} <b className="w" style={{ fontWeight: 600, fontSize: 16, color: 'var(--text)' }}>{Math.min(LAPS, Math.max(1, Math.ceil(lap)))}</b> / {LAPS}</span>
            <span>{L.time} <b style={{ fontWeight: 500, color: 'var(--text)' }}>{clock}</b></span>
            <span>{L.running} <b style={{ fontWeight: 500, color: 'var(--text)' }}>{running}</b> / {CARS.length}</span>
            {lap >= LAPS && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}><svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12"><path d="M0 0h4v4H0zM8 0h4v4H8zM4 4h4v4H4zM12 4h4v4h-4zM0 8h4v4H0zM8 8h4v4H8z" fill="currentColor" /></svg>{L.flag}</span>}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap' }}>
            {/* таблица позиций */}
            <div className="tower" role="list" aria-label={L.tower} style={{ flex: '0 0 288px', borderRight: '1px solid var(--line)', padding: '8px 0' }}>
              {order.map((o, k) => {
                const c = CARS[o.i], on = focus === o.i
                return (
                  <button key={c.code} className="tw" role="listitem" onClick={() => setFocus(o.i)} aria-pressed={on}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', height: 32, padding: '0 16px', border: 0, borderRadius: 0, background: on ? '#1A1B1F' : 'transparent', color: 'var(--text)', font: '400 13px var(--font)', textAlign: 'left', cursor: 'pointer', opacity: o.out ? 0.5 : 1 }}>
                    <span style={{ width: 20, color: k === 0 && !o.out ? 'var(--best)' : 'var(--text3)' }}>{o.out ? '—' : k + 1}</span>
                    <span style={{ width: 3, height: 16, background: TEAMS[c.row.team].color }} />
                    <span className="w" style={{ flex: 1, fontWeight: 500, fontSize: 13 }}>{c.code}</span>
                    <span style={{ color: o.out ? '#E5484D' : 'var(--text2)' }}>{gapOf(o, k)}</span>
                  </button>
                )
              })}
            </div>

            {/* карта */}
            <div style={{ flex: '1 1 480px', minWidth: 0, padding: 24, position: 'relative' }}>
              <div style={{ position: 'relative', width: '100%', aspectRatio: '960/580' }}>
                <svg role="img" aria-label={L.mapA} viewBox="0 0 960 580" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                  <path d={TRACK} fill="none" stroke="#1E1F23" strokeWidth="28" strokeLinejoin="round" />
                  <path d={TRACK} fill="none" stroke="#3A3B40" strokeWidth="1" strokeDasharray="2 10" />
                  <line {...SF} stroke="#F2F2F0" strokeWidth="4" strokeDasharray="3 3" />
                </svg>
                {order.map((o) => {
                  const [x, y] = at(o.p), on = focus === o.i
                  return <span key={o.i} aria-hidden="true" style={{ position: 'absolute', left: pct(x, 960), top: pct(y, 580), width: on ? 18 : 12, height: on ? 18 : 12, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: TEAMS[CARS[o.i].row.team].color, boxShadow: '0 0 0 3px #0F1012' + (on ? ',0 0 0 6px rgba(242,242,240,.25)' : ''), zIndex: on ? 20 : 2, opacity: o.out ? 0.25 : 1 }} />
                })}
                <span aria-hidden="true" style={{ position: 'absolute', left: pct(fxy[0], 960), top: pct(fxy[1], 580), transform: 'translate(14px,-140%)', background: 'var(--text)', color: 'var(--bg)', font: '500 12px var(--font)', padding: '4px 8px', borderRadius: 6, zIndex: 30 }}>{fc.code}</span>
              </div>
            </div>

            {/* выбранный пилот */}
            <div className="side" style={{ flex: '0 1 272px', minWidth: 240, borderLeft: '1px solid var(--line)', padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 4, height: 32, background: ft.color }} />
                <span><span style={{ display: 'block', fontSize: 13, color: 'var(--text2)' }}>{fc.row.first[en]}</span><span className="w" style={{ display: 'block', fontWeight: 600, fontSize: 22, lineHeight: 1.1, letterSpacing: '-.02em' }}>{fc.row.last[en]}</span></span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text3)' }}>{ft.name} · #{fc.row.num}</div>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div><dt style={dt}>{L.pos}</dt><dd className="w" style={{ margin: '4px 0 0', fontWeight: 600, fontSize: 32, lineHeight: 1, color: fk === 0 && !fo.out ? 'var(--best)' : 'var(--text)' }}>{fo.out ? '—' : fk + 1}</dd></div>
                <div><dt style={dt}>{L.gap}</dt><dd style={{ margin: '8px 0 0', fontSize: 16, fontWeight: 500 }}>{gapOf(fo, fk)}</dd></div>
                <div><dt style={dt}>{L.lap}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{fo.out ? fc.dnfLap : Math.min(LAPS, Math.max(1, Math.ceil(fo.p)))} / {LAPS}</dd></div>
                <div><dt style={dt}>{L.final}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{fc.dnfLap ? L.out : 'P' + fc.row.pos}</dd></div>
              </dl>
              <p style={{ margin: 'auto 0 0', fontSize: 12, color: 'var(--text3)' }}>{L.pick}</p>
            </div>
          </div>

          {/* таймлайн */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px', padding: '16px 24px', borderTop: '1px solid var(--line)' }}>
            <button onClick={toggle} aria-label={playing ? L.pause : L.play} className="icon-btn">
              {playing
                ? <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><rect x="1.5" y="1" width="3" height="10" fill="currentColor" /><rect x="7.5" y="1" width="3" height="10" fill="currentColor" /></svg>
                : <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 1l8 5-8 5z" fill="currentColor" /></svg>}
            </button>
            <div style={{ flex: '1 1 320px', position: 'relative', paddingTop: 12 }}>
              {EVENTS.slice(1).map((e, i) => <span key={i} aria-hidden="true" title={evText(e)} style={{ position: 'absolute', top: 0, left: pct(e.lap, LAPS), width: 2, height: 8, background: evColor(e), transform: 'translateX(-1px)' }} />)}
              <input type="range" min={0} max={LAPS} step={0.1} value={lap.toFixed(1)} onChange={(e) => setLap(+e.target.value)} aria-label={L.seekA} style={{ width: '100%', margin: 0 }} />
            </div>
            <div role="group" aria-label={L.speedA} style={{ display: 'flex', gap: 4 }}>
              {SPEEDS.map((v) => {
                const on = speed === v
                return <button key={v} onClick={() => setSpeed(v)} aria-pressed={on} style={{ minWidth: 48, height: 36, padding: '0 8px', border: `1px solid ${on ? 'var(--text)' : 'var(--line3)'}`, background: on ? 'var(--text)' : 'transparent', color: on ? 'var(--bg)' : 'var(--text)', font: '500 13px var(--font)', cursor: 'pointer' }}>×{v}</button>
              })}
            </div>
          </div>
        </section>

        <section style={{ marginTop: 64, display: 'flex', flexWrap: 'wrap', gap: '32px 64px' }}>
          <div style={{ flex: '0 1 320px' }}>
            <h2 className="w" style={{ margin: 0, fontWeight: 600, fontSize: 32, lineHeight: 1, letterSpacing: '-.03em' }}>{L.events}</h2>
            <p style={{ margin: '12px 0 0', color: 'var(--text2)', fontSize: 15 }}>{L.eventsS}</p>
          </div>
          <div role="list" style={{ flex: '1 1 480px', borderTop: '1px solid var(--text)' }}>
            {EVENTS.map((e, i) => (
              <button key={i} className="ev" role="listitem" onClick={() => { setLap(Math.max(0, e.lap - (e.lap === LAPS ? 0.6 : 0.4))); setPlaying(!reduce) }}
                style={{ display: 'flex', alignItems: 'center', gap: 20, width: '100%', padding: '16px 0', border: 0, borderBottom: '1px solid var(--line)', borderRadius: 0, background: 'transparent', color: 'var(--text)', font: '400 15px var(--font)', textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ width: 72, color: 'var(--text3)', fontSize: 13 }}>{L.lap} {Math.max(1, e.lap)}</span>
                <span style={{ width: 3, height: 20, background: evColor(e) }} />
                <span style={{ flex: 1 }}>{evText(e)}</span>
                <span aria-hidden="true" style={{ color: 'var(--text3)' }}>→</span>
              </button>
            ))}
          </div>
        </section>
        <p style={{ margin: '32px 0 0', fontSize: 12, color: 'var(--text3)' }}>{L.note}</p>
      </main>
      <Footer wide short />
    </div>
  )
}
