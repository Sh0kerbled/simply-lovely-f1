import { useEffect, useMemo, useRef, useState } from 'react'
import { f1 } from '../api'
import { Footer, Header } from '../components/Layout'
import { Pick } from '../components/Pick'
import { KIND } from '../data/kinds'
import { p2, useLoad, useReducedMotion } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'
import { at, demoRace, fromApi, standings, timeAt, where, type Ev } from '../telemetry/replay'

const T: Dict<{
  kicker: string; title: string; gp: string; other: string; player: string; lap: string; time: string; running: string; flag: string; tower: string; mapA: string
  pos: string; gap: string; final: string; pick: string; leader: string; out: string; lapD: (n: number) => string; sec: string
  seekA: string; speedA: string; play: string; pause: string; events: string; eventsS: string; start: string; finish: (n: string) => string; dnf: (n: string) => string; note: string
  noteReal: string; noteXY: string; round: string; year: string; race: string; pits: string; tyre: string; tyres: Record<string, string>; loading: string; failed: string
}> = {
  ru: { kicker: 'Раунд 22 · 29 ноября 2026', title: 'Повтор гонки', gp: 'Гран-при Катара', other: 'Другие гонки', player: 'Проигрыватель повтора',
    lap: 'Круг', time: 'Время', running: 'В гонке', flag: 'Финиш', tower: 'Позиции', mapA: 'Схема трассы с позициями болидов',
    pos: 'Позиция', gap: 'Отставание', final: 'Итог', pick: 'Выберите пилота в таблице, чтобы следить за ним', leader: 'Лидер', out: 'Сход',
    lapD: (n) => '+' + n + (n === 1 ? ' круг' : ' круга'), sec: ' с', seekA: 'Перемотка по кругам', speedA: 'Скорость повтора', play: 'Запустить', pause: 'Пауза',
    events: 'События гонки', eventsS: 'Нажмите на событие, чтобы перемотать повтор к нему', start: 'Старт гонки', finish: (n) => 'Финиш — победа: ' + n, dnf: (n) => 'Сход: ' + n,
    note: 'Демо: порядок и отставания на финише — официальный протокол Катара 2026, позиции по ходу гонки смоделированы на условной трассе. Загрузите гонку в админке («Данные F1»), и здесь будет она.',
    noteReal: 'Позиции и отставания посчитаны по времени начала и длительности кругов (OpenF1 / FastF1). Точка на карте — доля пройденного круга, положение примерное.',
    noteXY: 'Позиции и отставания посчитаны по времени начала и длительности кругов, точки на карте — реальные координаты болидов (раз в секунду, OpenF1 / FastF1).',
    round: 'Раунд', year: 'Сезон', race: 'Гонка', pits: 'Пит-стопы', tyre: 'Шины', tyres: { S: 'Мягкие', M: 'Средние', H: 'Жёсткие', I: 'Промежуточные', W: 'Дождевые' }, loading: 'Загружаю…', failed: 'Не удалось получить данные гонки. Попробуйте обновить страницу.' },
  kz: { kicker: '22-раунд · 29 қараша 2026', title: 'Жарыс қайталауы', gp: 'Катар Гран-приі', other: 'Басқа жарыстар', player: 'Қайталау ойнатқышы',
    lap: 'Айналым', time: 'Уақыт', running: 'Жарыста', flag: 'Мәре', tower: 'Позициялар', mapA: 'Болидтер позициясы бар трасса сызбасы',
    pos: 'Позиция', gap: 'Артта қалу', final: 'Қорытынды', pick: 'Бақылау үшін кестеден пилотты таңдаңыз', leader: 'Көшбасшы', out: 'Шықты',
    lapD: (n) => '+' + n + ' айналым', sec: ' с', seekA: 'Айналымдар бойынша айналдыру', speedA: 'Қайталау жылдамдығы', play: 'Іске қосу', pause: 'Кідірту',
    events: 'Жарыс оқиғалары', eventsS: 'Қайталауды оқиғаға айналдыру үшін басыңыз', start: 'Жарыс басталды', finish: (n) => 'Мәре — жеңімпаз: ' + n, dnf: (n) => 'Шықты: ' + n,
    note: 'Демо: мәредегі тәртіп пен артта қалу — Катар 2026 ресми хаттамасы, жарыс барысындағы позициялар шартты трассада модельденген. Жарысты әкімшілікте жүктеңіз («F1 деректері»), сонда осында сол көрсетіледі.',
    noteReal: 'Позициялар мен артта қалу айналымдардың басталу уақыты мен ұзақтығы бойынша есептелген (OpenF1 / FastF1). Картадағы нүкте — айналымның өтілген үлесі, орны шамамен.',
    noteXY: 'Позициялар мен артта қалу айналымдардың басталу уақыты мен ұзақтығы бойынша есептелген, картадағы нүктелер — болидтердің нақты координаттары (секундына бір рет, OpenF1 / FastF1).',
    round: 'Раунд', year: 'Маусым', race: 'Жарыс', pits: 'Пит-стоптар', tyre: 'Шиналар', tyres: { S: 'Жұмсақ', M: 'Орташа', H: 'Қатты', I: 'Аралық', W: 'Жаңбырлы' }, loading: 'Жүктелуде…', failed: 'Жарыс деректерін алу мүмкін болмады. Бетті жаңартып көріңіз.' },
  en: { kicker: 'Round 22 · 29 November 2026', title: 'Race replay', gp: 'Qatar Grand Prix', other: 'Other races', player: 'Replay player',
    lap: 'Lap', time: 'Time', running: 'Running', flag: 'Chequered flag', tower: 'Positions', mapA: 'Track map with car positions',
    pos: 'Position', gap: 'Gap', final: 'Result', pick: 'Pick a driver in the table to follow them', leader: 'Leader', out: 'DNF',
    lapD: (n) => '+' + n + (n === 1 ? ' lap' : ' laps'), sec: 's', seekA: 'Scrub through laps', speedA: 'Replay speed', play: 'Play', pause: 'Pause',
    events: 'Race events', eventsS: 'Click an event to jump the replay to it', start: 'Lights out', finish: (n) => 'Finish — ' + n + ' wins', dnf: (n) => 'Retired: ' + n,
    note: 'Demo: finishing order and gaps follow the official Qatar 2026 classification; in-race positions are modelled on a stand-in track. Load a race in the admin (“F1 data”) and it will show here.',
    noteReal: 'Positions and gaps are computed from lap start times and durations (OpenF1 / FastF1). A dot on the map is the share of the lap completed, so its spot is approximate.',
    noteXY: 'Positions and gaps are computed from lap start times and durations; dots on the map are the cars’ real coordinates (once per second, OpenF1 / FastF1).',
    round: 'Round', year: 'Season', race: 'Race', pits: 'Pit stops', tyre: 'Tyres', tyres: { S: 'Soft', M: 'Medium', H: 'Hard', I: 'Intermediate', W: 'Wet' }, loading: 'Loading…', failed: 'Could not load the race. Try refreshing the page.' },
}

const pct = (v: number, m: number) => ((v / m) * 100).toFixed(2) + '%'
const SPEEDS = [10, 30, 60]
const dt = { fontSize: 12, color: 'var(--text3)' } as const

const path = (S: [number, number][]) => S.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + 'Z'
const startLine = (S: [number, number][]) => { // линия старта поперёк трассы
  const a = S[0], b = S[2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, c = Math.cos(ang) * 14, s = Math.sin(ang) * 14
  return { x1: a[0] + c, y1: a[1] + s, x2: a[0] - c, y2: a[1] - s }
}

export default function Replay() {
  const L = useT(T)
  const { lang } = useLang()
  const en = lang === 'en' ? 1 : 0
  const li = lang === 'en' ? 2 : lang === 'kz' ? 1 : 0
  const reduce = useReducedMotion()

  // ---- выбор гонки: сезон → гонка (спринты тоже). Пока ничего не загружено — демо Катара ----
  const [sid, setSid] = useState<number | null>(() => Number(new URLSearchParams(window.location.search).get('s')) || null)
  const [year, setYear] = useState<number | undefined>()
  const years = useLoad(f1.years, [])
  const rep = useLoad(() => (sid ? f1.replay(sid) : Promise.resolve(null)), [sid])
  const yr = year ?? rep.data?.event.year ?? (sid ? undefined : years.data?.loaded[0])
  const cal = useLoad(() => (yr != null ? f1.calendar(yr) : Promise.resolve(null)), [yr])
  const races = (cal.data?.events ?? []).flatMap((e) => e.sessions.filter((x) => x.loaded && (x.kind === 'R' || x.kind === 'S')).map((x) => ({ e, x })))
  useEffect(() => { // гонка не выбрана → последняя загруженная гонка года
    if (!sid && cal.data && cal.data.year === yr) { const last = races.filter((r) => r.x.kind === 'R').pop() ?? races[races.length - 1]; if (last) setSid(last.x.id) }
  }, [sid, cal.data]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (id: number) => { setSid(id); window.history.replaceState(null, '', '?s=' + id) }

  const real = rep.data && rep.data.cars.some((c) => c.b.length > 1) ? rep.data : null
  const race = useMemo(() => (real ? fromApi(real) : demoRace(en as 0 | 1)), [real, en])
  const { laps: LAPS, end: END, cars: CARS, track: S, events: EVENTS } = race
  const TRACK = useMemo(() => path(S), [S])
  const SF = useMemo(() => startLine(S), [S])
  const status = years.loading || rep.loading || cal.loading ? L.loading : rep.error ? L.failed : ''

  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(!reduce)
  const [speed, setSpeed] = useState(30)
  const [focus, setFocus] = useState(0)
  const speedRef = useRef(speed)
  speedRef.current = speed
  useEffect(() => { setT(reduce ? END * 0.02 : 0); setFocus(0); setPlaying(!reduce) }, [race]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!playing) return
    let last = Date.now()
    const id = setInterval(() => {
      const now = Date.now(), d = (now - last) / 1000
      last = now
      setT((v) => {
        const next = Math.min(END, v + d * speedRef.current)
        if (next >= END) setPlaying(false)
        return next
      })
    }, 50)
    return () => clearInterval(id)
  }, [playing, END])

  const order = useMemo(() => standings(race, t), [race, t])
  const lead = order[0]
  const lap = lead.p // круг лидера — шкала для счётчика и событий
  const posOf = new Map(order.map((o, k) => [o.i, k] as const))
  const gapOf = (o: (typeof order)[number], k: number) => {
    if (o.out) return L.out
    if (k === 0) return L.leader
    const g = lead.p - o.p
    if (g >= 1) return L.lapD(Math.floor(g))
    return '+' + Math.max(0, t - timeAt(CARS[lead.i], o.p)).toFixed(1) + L.sec // сколько секунд назад лидер был в этой точке
  }

  const fo = order.find((o) => o.i === focus) ?? order[0], fk = posOf.get(fo.i)!, fc = CARS[fo.i], fxy = where(fc, t) ?? at(S, fo.p)
  const fLap = Math.min(LAPS, Math.max(1, Math.ceil(fo.p)))
  const fTyre = fc.tyres[fLap - 1]
  const secs = Math.floor(t)
  const clock = Math.floor(secs / 3600) + ':' + p2(Math.floor((secs % 3600) / 60)) + ':' + p2(secs % 60)
  const running = order.filter((o) => !o.out).length
  const evText = (e: Ev) => e.kind === 'start' ? L.start : e.kind === 'finish' ? L.finish(e.car!.first + ' ' + e.car!.last) : L.dnf(e.car!.first + ' ' + e.car!.last)
  const evColor = (e: Ev) => e.kind === 'start' ? 'var(--text)' : e.kind === 'finish' ? 'var(--best)' : e.car!.color
  const toggle = () => { if (t >= END) setT(0); setPlaying(!playing) }
  const ev = real?.event
  const [gpName, place] = ev ? [ev.name + (real!.kind === 'S' ? ' · ' + KIND.S[li] : ''), [ev.location, ev.country].filter(Boolean).join(', ')] : [L.gp, 'Lusail International Circuit']

  return (
    <div>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '64px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '24px 48px' }}>
          <div>
            <div className="r1 kicker">{ev ? `${L.round} ${ev.round} · ${ev.date.split('-').reverse().join('.')}` : L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '16px 0 0', fontWeight: 600, fontSize: 88, lineHeight: 0.95, letterSpacing: '-.035em' }}>{L.title}</h1>
            <p className="r2" style={{ margin: '16px 0 0', color: 'var(--text2)' }}>{gpName} · {place}</p>
          </div>
          <Link className="u r2" href="/calendar" style={{ fontSize: 14, fontWeight: 500 }}>{L.other} →</Link>
        </section>

        {(years.data?.loaded.length ?? 0) > 0 && (
          <div className="picks" style={{ marginTop: 32 }}>
            <Pick label={L.year} value={yr ?? ''} onChange={(v) => { setYear(Number(v)); setSid(null) }} options={(years.data?.loaded ?? []).map((y) => [y, String(y)])} />
            <Pick label={L.race} value={sid ?? ''} onChange={(v) => go(Number(v))} options={races.map((r) => [r.x.id, `${r.e.round}. ${r.e.name}${r.x.kind === 'S' ? ' · ' + KIND.S[li] : ''}`])} />
          </div>
        )}
        {status && <p role="status" style={{ margin: '16px 0 0', fontSize: 13, color: 'var(--text3)' }}>{status}</p>}

        <section aria-label={L.player} className="r2" style={{ marginTop: 48, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-block)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 32px', padding: '16px 24px', borderBottom: '1px solid var(--line)', fontSize: 13, color: 'var(--text2)' }}>
            <span>{L.lap} <b className="w" style={{ fontWeight: 600, fontSize: 16, color: 'var(--text)' }}>{Math.min(LAPS, Math.max(1, Math.ceil(lap)))}</b> / {LAPS}</span>
            <span>{L.time} <b style={{ fontWeight: 500, color: 'var(--text)' }}>{clock}</b></span>
            <span>{L.running} <b style={{ fontWeight: 500, color: 'var(--text)' }}>{running}</b> / {CARS.length}</span>
            {t >= END && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}><svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12"><path d="M0 0h4v4H0zM8 0h4v4H8zM4 4h4v4H4zM12 4h4v4h-4zM0 8h4v4H0zM8 8h4v4H8z" fill="currentColor" /></svg>{L.flag}</span>}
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
                    <span style={{ width: 3, height: 16, background: c.color }} />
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
                  const [x, y] = where(CARS[o.i], t) ?? at(S, o.p), on = focus === o.i
                  return <span key={o.i} aria-hidden="true" style={{ position: 'absolute', left: pct(x, 960), top: pct(y, 580), width: on ? 18 : 12, height: on ? 18 : 12, transform: 'translate(-50%,-50%)', borderRadius: '50%', background: CARS[o.i].color, boxShadow: '0 0 0 3px #0F1012' + (on ? ',0 0 0 6px rgba(242,242,240,.25)' : ''), zIndex: on ? 20 : 2, opacity: o.out ? 0.25 : 1 }} />
                })}
                <span aria-hidden="true" style={{ position: 'absolute', left: pct(fxy[0], 960), top: pct(fxy[1], 580), transform: 'translate(14px,-140%)', background: 'var(--text)', color: 'var(--bg)', font: '500 12px var(--font)', padding: '4px 8px', borderRadius: 6, zIndex: 30 }}>{fc.code}</span>
              </div>
            </div>

            {/* выбранный пилот */}
            <div className="side" style={{ flex: '0 1 272px', minWidth: 240, borderLeft: '1px solid var(--line)', padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 4, height: 32, background: fc.color }} />
                <span><span style={{ display: 'block', fontSize: 13, color: 'var(--text2)' }}>{fc.first}</span><span className="w" style={{ display: 'block', fontWeight: 600, fontSize: 22, lineHeight: 1.1, letterSpacing: '-.02em' }}>{fc.last}</span></span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text3)' }}>{fc.team}{fc.num != null && ` · #${fc.num}`}</div>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div><dt style={dt}>{L.pos}</dt><dd className="w" style={{ margin: '4px 0 0', fontWeight: 600, fontSize: 32, lineHeight: 1, color: fk === 0 && !fo.out ? 'var(--best)' : 'var(--text)' }}>{fo.out ? '—' : fk + 1}</dd></div>
                <div><dt style={dt}>{L.gap}</dt><dd style={{ margin: '8px 0 0', fontSize: 16, fontWeight: 500 }}>{gapOf(fo, fk)}</dd></div>
                <div><dt style={dt}>{L.lap}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{fo.out ? fc.b.length - 1 : fLap} / {LAPS}</dd></div>
                <div><dt style={dt}>{L.final}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{fc.out ? L.out : fc.pos ? 'P' + fc.pos : '—'}</dd></div>
                {fc.tyres && <div><dt style={dt}>{L.tyre}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{L.tyres[fTyre] ?? '—'}</dd></div>}
                {fc.tyres && <div><dt style={dt}>{L.pits}</dt><dd style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 500 }}>{fc.pits.filter((n) => n < fo.p).length}</dd></div>}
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
              {EVENTS.slice(1).map((e, i) => <span key={i} aria-hidden="true" title={evText(e)} style={{ position: 'absolute', top: 0, left: pct(e.t, END), width: 2, height: 8, background: evColor(e), transform: 'translateX(-1px)' }} />)}
              <input type="range" min={0} max={Math.ceil(END)} step={1} value={Math.round(t)} onChange={(e) => setT(+e.target.value)} aria-label={L.seekA} style={{ width: '100%', margin: 0 }} />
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
              <button key={i} className="ev" role="listitem" onClick={() => { setT(Math.max(0, e.t - 40)); setPlaying(!reduce) }}
                style={{ display: 'flex', alignItems: 'center', gap: 20, width: '100%', padding: '16px 0', border: 0, borderBottom: '1px solid var(--line)', borderRadius: 0, background: 'transparent', color: 'var(--text)', font: '400 15px var(--font)', textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ width: 72, color: 'var(--text3)', fontSize: 13 }}>{L.lap} {Math.max(1, e.lap)}</span>
                <span style={{ width: 3, height: 20, background: evColor(e) }} />
                <span style={{ flex: 1 }}>{evText(e)}</span>
                <span aria-hidden="true" style={{ color: 'var(--text3)' }}>→</span>
              </button>
            ))}
          </div>
        </section>
        <p style={{ margin: '32px 0 0', fontSize: 12, color: 'var(--text3)' }}>{!real ? L.note : CARS.some((c) => c.xy) ? L.noteXY : L.noteReal}</p>
      </main>
      <Footer wide short />
    </div>
  )
}
