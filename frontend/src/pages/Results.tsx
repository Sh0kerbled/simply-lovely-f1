import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { f1, type F1Result, type F1SessionData } from '../api'
import { Footer, Header } from '../components/Layout'
import { Pick } from '../components/Pick'
import { fmtMs, splitName } from '../data/fmt'
import { KIND, teamColor } from '../data/kinds'
import { useLoad } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'

const T: Dict<{
  kicker: string; podium: string; winner: string; photoA: string; m: string[]; pts: string
  tl1: string; tl: string; classT: string; classS: string; pos: string; driver: string; team: string; laps: string; gap: string
  lap1: string; lapN: string; dnf: string; sec: string; source: string; toCal: string; toTel: string; toRep: string
  year: string; gp: string; session: string; loading: string; empty: string; failed: string; best: string; pole: string; field: string
}> = {
  ru: { kicker: 'Раунд', podium: 'Подиум', winner: 'Победитель', photoA: 'Фото пилота',
    m: ['Время победителя', 'Кругов', 'Финишировали', 'Сходы'], pts: 'Очки', tl1: 'Время гонки', tl: 'Отставание',
    classT: 'Остальные пилоты', classS: 'Позиции с 4-й', pos: 'Поз.', driver: 'Пилот', team: 'Команда', laps: 'Круги', gap: 'Отставание',
    lap1: '+1 круг', lapN: '+{n} кр.', dnf: 'Сход', sec: ' с', source: 'Данные: OpenF1 и FastF1 — неофициальные источники, возможны расхождения с протоколом.', toCal: 'Все этапы сезона', toTel: 'Телеметрия сессии', toRep: 'Повтор гонки',
    year: 'Сезон', gp: 'Гран-при', session: 'Сессия', loading: 'Загружаю…', empty: 'В базе пока нет загруженных результатов. Загрузите сессию в админке: «Данные F1».', failed: 'Не удалось получить результаты. Попробуйте обновить страницу.', best: 'Лучшее время', pole: 'Поул', field: 'Участников' },
  kz: { kicker: 'Раунд', podium: 'Подиум', winner: 'Жеңімпаз', photoA: 'Пилот суреті',
    m: ['Жеңімпаз уақыты', 'Айналым', 'Мәреге жетті', 'Шығып қалды'], pts: 'Ұпай', tl1: 'Жарыс уақыты', tl: 'Артта қалу',
    classT: 'Қалған пилоттар', classS: '4-орыннан бастап', pos: 'Поз.', driver: 'Пилот', team: 'Команда', laps: 'Айналым', gap: 'Артта қалу',
    lap1: '+1 айналым', lapN: '+{n} айн.', dnf: 'Шықты', sec: ' с', source: 'Деректер: OpenF1 және FastF1 — бейресми көздер, хаттамадан айырмашылық болуы мүмкін.', toCal: 'Маусымның барлық кезеңдері', toTel: 'Сессия телеметриясы', toRep: 'Жарыс қайталауы',
    year: 'Маусым', gp: 'Гран-при', session: 'Сессия', loading: 'Жүктелуде…', empty: 'Базада жүктелген нәтижелер әлі жоқ. Сессияны әкімшілікте жүктеңіз: «F1 деректері».', failed: 'Нәтижелерді алу мүмкін болмады. Бетті жаңартып көріңіз.', best: 'Үздік уақыт', pole: 'Поул', field: 'Қатысушы' },
  en: { kicker: 'Round', podium: 'Podium', winner: 'Winner', photoA: 'Photo of',
    m: ['Winning time', 'Laps', 'Finishers', 'Retirements'], pts: 'Points', tl1: 'Race time', tl: 'Gap',
    classT: 'Rest of the field', classS: 'From 4th place', pos: 'Pos', driver: 'Driver', team: 'Team', laps: 'Laps', gap: 'Gap',
    lap1: '+1 lap', lapN: '+{n} laps', dnf: 'DNF', sec: 's', source: 'Data: OpenF1 and FastF1 — unofficial sources, may differ from the official classification.', toCal: 'All rounds of the season', toTel: 'Session telemetry', toRep: 'Race replay',
    year: 'Season', gp: 'Grand Prix', session: 'Session', loading: 'Loading…', empty: 'No results loaded yet. Load a session in the admin: “F1 data”.', failed: 'Could not load the results. Try refreshing the page.', best: 'Best time', pole: 'Pole', field: 'Drivers' },
}

const css = `
.page-res .ht{font-size:96px}
@media (max-width:820px){.page-res .ht{font-size:40px!important}.page-res .pod{flex-direction:column!important;align-items:stretch!important}
.page-res .pd1{order:-2}.page-res .pd2{order:-1}.page-res .pcx{min-height:0!important;flex:none!important}.page-res .stp{display:none!important}.page-res .ph{height:240px!important}}`

/** Строка, которая уменьшает шрифт, пока не влезет в ширину контейнера (длинные ФИО на подиуме). */
function FitText({ max, min, className, style, children }: { max: number; min: number; className?: string; style?: CSSProperties; children: string }) {
  const box = useRef<HTMLDivElement>(null)
  const span = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(max)
  useLayoutEffect(() => {
    const fit = () => {
      if (!box.current || !span.current) return
      span.current.style.fontSize = max + 'px'
      const natural = span.current.offsetWidth, avail = box.current.clientWidth
      const next = natural && avail ? Math.max(min, Math.min(max, Math.floor((max * avail) / natural * 0.98))) : max
      span.current.style.fontSize = next + 'px' // вернуть сразу: если next не изменился, React перерисовывать не станет
      setSize(next)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box.current!)
    document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [max, min, children])
  return <div ref={box} style={{ whiteSpace: 'nowrap', overflow: 'hidden' }}><span ref={span} className={className} style={{ display: 'inline-block', ...style, fontSize: size }}>{children}</span></div>
}

export default function Results() {
  const L = useT(T)
  const { lang } = useLang()
  const li = lang === 'en' ? 2 : lang === 'kz' ? 1 : 0
  const [sid, setSid] = useState<number | null>(() => Number(new URLSearchParams(window.location.search).get('s')) || null)
  const [year, setYear] = useState<number | undefined>()
  const years = useLoad(f1.years, [])
  const sess = useLoad(() => (sid ? f1.session(sid) : Promise.resolve(null)), [sid])
  // год: выбранный → год сессии из ссылки → последний год, где есть загруженные сессии
  const yr = year ?? sess.data?.event.year ?? (sid ? undefined : years.data?.loaded[0])
  const fetchable = yr != null || (!!years.data && (!sid || sess.error))
  const cal = useLoad(() => (fetchable ? f1.calendar(yr) : Promise.resolve(null)), [yr, fetchable])
  const events = (cal.data?.events ?? []).filter((e) => e.sessions.some((s) => s.loaded))

  // сессия не выбрана → последний этап года, где загружена гонка (или хоть что-то)
  useEffect(() => {
    if (sid || !cal.data || cal.data.year !== yr) return // cal.data может быть ещё от прежнего года
    const last = events[events.length - 1]
    const pick = last?.sessions.filter((s) => s.loaded)
    const s = pick?.find((x) => x.kind === 'R') ?? pick?.[pick.length - 1]
    if (s) setSid(s.id)
  }, [sid, cal.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id: number | null) => { setSid(id); if (id) window.history.replaceState(null, '', '?s=' + id) }
  const data: F1SessionData | null = sess.data
  const cur = data && events.find((e) => e.round === data.event.round)
  const kindName = (k: string, fallback: string) => KIND[k]?.[li] ?? fallback

  const rows = data?.results ?? []
  const race = data?.kind === 'R' || data?.kind === 'S'
  const qual = data?.kind === 'Q' || data?.kind === 'SQ'
  const win = rows[0]
  const bestQ = (r: F1Result) => r.q.filter((x): x is number => x != null).pop() ?? null // Q3, иначе Q2, иначе Q1
  const lapsBehind = (r: F1Result) => (race && win?.laps && r.laps != null ? win.laps - r.laps : 0)
  // не финишировал: статус не «Finished» и не «+N Lap» / «Lapped» (у FastF1 причина схода — любое другое слово)
  const retired = (r: F1Result) => race && r.status !== '' && !/finish|lap/i.test(r.status)
  const nc = (r: F1Result) => r.position == null || retired(r)
  const gapTxt = (r: F1Result) => {
    if (nc(r)) return /dsq|dns/i.test(r.status) ? r.status : L.dnf
    const lb = lapsBehind(r)
    if (race && lb > 0) return lb === 1 ? L.lap1 : L.lapN.replace('{n}', String(lb))
    if (qual) { const b = bestQ(r), w = win && bestQ(win); return b != null && w != null ? '+' + ((b - w) / 1000).toFixed(3) + L.sec : '—' }
    return r.time_ms != null ? '+' + (r.time_ms / 1000).toFixed(3) + L.sec : '—'
  }
  const leadTxt = (r: F1Result) => (qual ? (bestQ(r) != null ? fmtMs(bestQ(r)!) : '—') : r.time_ms != null ? fmtMs(r.time_ms) : '—')
  const finishers = rows.filter((r) => !nc(r)).length
  const hasPts = rows.some((r) => r.points > 0)
  const meta: [string, string][] = !data ? [] : race
    ? [[L.m[0], win?.time_ms != null ? fmtMs(win.time_ms) : '—'], [L.m[1], String(win?.laps ?? '—')], [L.m[2], `${finishers}/${rows.length}`], [L.m[3], String(rows.length - finishers)]]
    : [[qual ? L.pole : L.best, win ? leadTxt(win) : '—'], [L.field, String(rows.length)]]
  const podium = rows.filter((r) => r.position != null && r.position <= 3).sort((a, b) => a.position! - b.position!)
  const rest = rows.filter((r) => !(r.position != null && r.position <= 3))
  const [gp1, ...gp2] = (data?.event.name ?? '').split(' ')

  const card = (r: F1Result) => {
    const pos = r.position as number, c = teamColor(r.color), first = pos === 1
    const [fn, ln] = splitName(r.name)
    return (
      <article key={r.abbr} className={`pc pcx p${pos} pd${pos}`} style={{ flex: '1 1 0', minWidth: 0, minHeight: first ? 600 : pos === 2 ? 560 : 530, position: 'relative', overflow: 'hidden', background: 'var(--panel)', border: '1px solid var(--line)', borderTop: `3px solid ${c}`, borderRadius: 'var(--r-block)', display: 'flex', flexDirection: 'column' }}>
        {/* слот фото: Driver.photo из админки (по номеру болида); пока — силуэт */}
        <div className="ph" style={{ position: 'relative', height: first ? 330 : 290, overflow: 'hidden', background: '#121316' }}>
          <svg className="phi" role="img" aria-label={`${L.photoA}: ${r.name}`} viewBox="0 0 200 220" preserveAspectRatio="xMidYMax meet" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: '92%' }}>
            <circle cx="100" cy="74" r="40" fill={c} fillOpacity=".22" />
            <path d="M18 220 Q22 136 100 128 Q178 136 182 220 Z" fill={c} fillOpacity=".22" />
            <path d="M60 128 L100 168 L140 128" fill="none" stroke={c} strokeOpacity=".5" strokeWidth="2" />
          </svg>
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%', background: 'linear-gradient(to top,#0F1012,rgba(15,16,18,0))' }} />
          <div style={{ position: 'absolute', left: 24, top: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="w" style={{ fontWeight: 500, fontSize: 15, color: first ? 'var(--best)' : 'var(--text2)', background: 'var(--bg)', padding: '4px 8px', borderRadius: 6 }}>P{pos}</span>
            {first && <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--best)' }}>{L.winner}</span>}
          </div>
        </div>
        <div style={{ position: 'relative', marginTop: 'auto', padding: '4px 26px 24px' }}>
          <FitText max={first ? 19 : 17} min={12} style={{ fontWeight: 400, color: 'var(--text2)' }}>{fn || ' '}</FitText>
          <div style={{ marginTop: 2 }}><FitText max={first ? 52 : 40} min={20} className="w" style={{ fontWeight: 600, lineHeight: 1, letterSpacing: '-.035em' }}>{ln}</FitText></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 14, color: 'var(--text2)' }}><span style={{ width: 8, height: 8, background: c }} />{r.team}{r.number != null && ` · #${r.number}`}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
            <div><div style={{ fontSize: 12, color: 'var(--text3)' }}>{first ? (race ? L.tl1 : qual ? L.pole : L.best) : L.tl}</div><div className="w" style={{ marginTop: 4, fontWeight: 500, fontSize: 22, letterSpacing: '-.02em', color: first ? 'var(--best)' : 'var(--text2)' }}>{first ? leadTxt(r) : gapTxt(r)}</div></div>
            {hasPts && <div style={{ textAlign: 'right' }}><div style={{ fontSize: 12, color: 'var(--text3)' }}>{L.pts}</div><div className="w" style={{ marginTop: 4, fontWeight: 600, fontSize: 22, color: c }}>+{r.points}</div></div>}
          </div>
        </div>
      </article>
    )
  }

  const col = { fontSize: 14, color: 'var(--text3)' } as const
  const status = years.loading || sess.loading || cal.loading ? L.loading : sess.error || cal.error ? L.failed : !data ? L.empty : ''
  return (
    <div className="page-res">
      <style>{css}</style>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '64px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '28px 48px' }}>
          <div>
            <div className="r1 kicker">{data ? `${L.kicker} ${data.event.round} · ${data.event.date.split('-').reverse().join('.')}` : L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '18px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{gp1}<br />{gp2.join(' ')}</h1>
            {data && <p className="r2" style={{ margin: '16px 0 0', color: 'var(--text2)' }}>{[data.event.location, data.event.country].filter(Boolean).join(', ')} · {kindName(data.kind, data.label)}</p>}
          </div>
          <dl className="r2" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 44px', margin: 0 }}>
            {meta.map(([l, v]) => <div key={l}><dt style={{ fontSize: 12, color: 'var(--text3)' }}>{l}</dt><dd className="w" style={{ margin: '6px 0 0', fontWeight: 600, fontSize: 30, lineHeight: 1, letterSpacing: '-.03em' }}>{v}</dd></div>)}
          </dl>
        </section>

        <div className="picks" style={{ marginTop: 40 }}>
          <Pick label={L.year} value={yr ?? ''} onChange={(v) => { setYear(Number(v)); setSid(null) }} options={(years.data?.loaded ?? (yr ? [yr] : [])).map((y) => [y, String(y)])} />
          <Pick label={L.gp} value={data?.event.round ?? ''} disabled={!events.length}
            onChange={(v) => { const e = events.find((x) => x.round === Number(v)); const ss = e?.sessions.filter((x) => x.loaded); go((ss?.find((x) => x.kind === 'R') ?? ss?.[ss.length - 1])?.id ?? null) }}
            options={events.map((e) => [e.round, `${e.round}. ${e.name}`])} />
          <Pick label={L.session} value={sid ?? ''} onChange={(v) => go(Number(v))}
            options={(cur?.sessions ?? []).filter((x) => x.loaded).map((x) => [x.id, kindName(x.kind, x.label)])} />
        </div>

        {status && <p role="status" style={{ padding: '72px 0', color: 'var(--text3)', maxWidth: 560 }}>{status}</p>}

        {data && podium.length > 0 && (
          <>
            <section aria-label={L.podium} className="pod" style={{ marginTop: 56, display: 'flex', alignItems: 'flex-end', gap: 16 }}>
              {[podium.find((r) => r.position === 2), podium.find((r) => r.position === 1), podium.find((r) => r.position === 3)].filter((r): r is F1Result => !!r).map(card)}
            </section>
            <div className="stp" aria-hidden="true" style={{ display: 'flex', gap: 16 }}>
              <div className="st" style={{ flex: 1, height: 16, background: '#141416', borderRadius: '0 0 8px 8px' }} /><div className="st" style={{ flex: 1, height: 32, background: '#18181B', borderRadius: '0 0 8px 8px' }} /><div className="st" style={{ flex: 1, height: 8, background: '#121214', borderRadius: '0 0 8px 8px' }} />
            </div>
          </>
        )}

        {data && rest.length > 0 && (
          <section style={{ marginTop: 88 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginBottom: 20 }}>
              <h2 className="h2 w rv" style={{ fontSize: 40 }}>{L.classT}</h2>
              <span style={{ fontSize: 13, color: 'var(--text3)' }}>{L.classS}</span>
            </div>
            <div role="table" aria-label={L.classT} style={{ borderTop: '1px solid var(--text)' }}>
              <div role="row" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--line)', fontSize: 12, color: 'var(--text3)' }}>
                <span role="columnheader" style={{ width: 44 }}>{L.pos}</span><span role="columnheader" style={{ flex: '1 1 220px' }}>{L.driver}</span>
                <span role="columnheader" className="hs" style={{ width: 168 }}>{L.team}</span><span role="columnheader" className="hs" style={{ width: 56, textAlign: 'right' }}>{L.laps}</span>
                <span role="columnheader" style={{ width: 200, textAlign: 'right' }}>{L.gap}</span>{hasPts && <span role="columnheader" style={{ width: 48, textAlign: 'right' }}>{L.pts}</span>}
              </div>
              {rest.map((r) => {
                const dead = nc(r), c = teamColor(r.color), [fn, ln] = splitName(r.name)
                const gapMs = !dead && !qual && lapsBehind(r) === 0 ? r.time_ms : null
                return (
                  <div role="row" key={r.abbr} className="rw rv" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0', borderBottom: '1px solid var(--line)', opacity: dead ? 0.7 : 1 }}>
                    <span role="cell" className="w" style={{ width: 44, fontWeight: 500, fontSize: 17, color: dead ? 'var(--accent)' : 'var(--text3)' }}>{dead ? 'NC' : String(r.position).padStart(2, '0')}</span>
                    <span role="cell" style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 14 }}>
                      <span style={{ flex: 'none', width: 4, height: 32, background: c }} />
                      <span style={{ minWidth: 0 }}><span style={{ fontWeight: 400, color: 'var(--text2)' }}>{fn}</span> <span className="w" style={{ fontWeight: 500, letterSpacing: '-.01em' }}>{ln}</span>{r.number != null && <span style={{ marginLeft: 10, fontSize: 12, color: 'var(--text3)' }}>#{r.number}</span>}</span>
                    </span>
                    <span role="cell" className="hs" style={{ width: 168, ...col }}>{r.team}</span>
                    <span role="cell" className="hs" style={{ width: 56, textAlign: 'right', ...col }}>{r.laps ?? '—'}</span>
                    <span role="cell" style={{ width: 200, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12 }}>
                      <span className="hs" aria-hidden="true" style={{ flex: 1, maxWidth: 112, height: 2, background: 'var(--line)', position: 'relative' }}>
                        <span className="gb" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: gapMs != null ? Math.min(100, (gapMs / 60000) * 100).toFixed(1) + '%' : '0%', background: c }} />
                      </span>
                      <span style={{ fontSize: 14, color: dead ? 'var(--accent)' : 'var(--text2)', whiteSpace: 'nowrap' }}>{gapTxt(r)}</span>
                    </span>
                    {hasPts && <span role="cell" className="w" style={{ width: 48, textAlign: 'right', fontWeight: 500, fontSize: 15, color: r.points ? 'var(--text)' : 'var(--text3)' }}>{r.points ? '+' + r.points : '—'}</span>}
                  </div>
                )
              })}
            </div>
          </section>
        )}
        {data && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, marginTop: 28 }}>
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>{L.source}</span>
            <span style={{ display: 'flex', gap: 28 }}>
              {race && <Link className="u" href={'/replays?s=' + data.id} style={{ fontSize: 14, fontWeight: 500 }}>{L.toRep} →</Link>}
              {data.telemetry && <Link className="u" href={'/telemetry?s=' + data.id} style={{ fontSize: 14, fontWeight: 500 }}>{L.toTel} →</Link>}
              <Link className="u" href={'/calendar?year=' + data.event.year} style={{ fontSize: 14, fontWeight: 500 }}>{L.toCal} →</Link>
            </span>
          </div>
        )}
      </main>
      <Footer wide short />
    </div>
  )
}
