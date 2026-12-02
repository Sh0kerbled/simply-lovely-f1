import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Footer, Header } from '../components/Layout'
import { QATAR_RACE, TEAMS, type Gap, type ResultRow } from '../data/season2026'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'

const T: Dict<{
  kicker: string; gp1: string; gp2: string; session: string; podium: string; winner: string; photoA: string; m: string[]; pts: string
  tl1: string; tl: string; classT: string; classS: string; pos: string; driver: string; team: string; laps: string; gap: string
  lap1: string; lap2: string; lap3: string; dnf: string; sec: string; source: string; toCal: string
}> = {
  ru: { kicker: 'Раунд 22 · 27–29 ноября 2026', gp1: 'Гран-при', gp2: 'Катара', session: 'Гонка', podium: 'Подиум', winner: 'Победитель', photoA: 'Фото пилота',
    m: ['Время победителя', 'Кругов', 'Финишировали', 'Сходы'], pts: 'Очки', tl1: 'Время гонки', tl: 'Отставание',
    classT: 'Остальные пилоты', classS: 'Позиции 4–22', pos: 'Поз.', driver: 'Пилот', team: 'Команда', laps: 'Круги', gap: 'Отставание',
    lap1: '+1 круг', lap2: '+2 круга', lap3: '+3 круга', dnf: 'Сход', sec: ' с', source: 'Протокол: formula1.com, официальные результаты гонки.', toCal: 'Все этапы сезона' },
  kz: { kicker: '22-раунд · 27–29 қараша 2026', gp1: 'Катар', gp2: 'Гран-приі', session: 'Жарыс', podium: 'Подиум', winner: 'Жеңімпаз', photoA: 'Пилот суреті',
    m: ['Жеңімпаз уақыты', 'Айналым', 'Мәреге жетті', 'Шығып қалды'], pts: 'Ұпай', tl1: 'Жарыс уақыты', tl: 'Артта қалу',
    classT: 'Қалған пилоттар', classS: '4–22 позициялар', pos: 'Поз.', driver: 'Пилот', team: 'Команда', laps: 'Айналым', gap: 'Артта қалу',
    lap1: '+1 айналым', lap2: '+2 айналым', lap3: '+3 айналым', dnf: 'Шықты', sec: ' с', source: 'Хаттама: formula1.com, ресми жарыс нәтижелері.', toCal: 'Маусымның барлық кезеңдері' },
  en: { kicker: 'Round 22 · 27–29 November 2026', gp1: 'Qatar', gp2: 'Grand Prix', session: 'Race', podium: 'Podium', winner: 'Winner', photoA: 'Photo of',
    m: ['Winning time', 'Laps', 'Finishers', 'Retirements'], pts: 'Points', tl1: 'Race time', tl: 'Gap',
    classT: 'Rest of the field', classS: 'Positions 4–22', pos: 'Pos', driver: 'Driver', team: 'Team', laps: 'Laps', gap: 'Gap',
    lap1: '+1 lap', lap2: '+2 laps', lap3: '+3 laps', dnf: 'DNF', sec: 's', source: 'Classification: formula1.com, official race result.', toCal: 'All rounds of the season' },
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
  const en = useLang().lang === 'en' ? 1 : 0
  const gapTxt = (g: Gap) => typeof g === 'number' ? '+' + g.toFixed(3) + L.sec : g === 'L1' ? L.lap1 : g === 'L2' ? L.lap2 : g === 'L3' ? L.lap3 : g === 'DNF' ? L.dnf : g
  const finishers = QATAR_RACE.filter((r) => r.pos !== 'NC').length
  const meta = [[L.m[0], '1:23:58'], [L.m[1], '57'], [L.m[2], `${finishers}/${QATAR_RACE.length}`], [L.m[3], String(QATAR_RACE.length - finishers)]]
  const [p1, p2nd, p3] = QATAR_RACE

  const card = (r: ResultRow) => {
    const pos = r.pos as number, c = TEAMS[r.team].color, win = pos === 1
    const name = `${r.first[en]} ${r.last[en]}`
    return (
      <article key={r.num} className={`pc pcx p${pos} pd${pos}`} style={{ flex: '1 1 0', minWidth: 0, minHeight: win ? 600 : pos === 2 ? 560 : 530, position: 'relative', overflow: 'hidden', background: 'var(--panel)', border: '1px solid var(--line)', borderTop: `3px solid ${c}`, borderRadius: 'var(--r-block)', display: 'flex', flexDirection: 'column' }}>
        {/* слот фото: Driver.photo из админки (по номеру болида); пока — силуэт */}
        <div className="ph" style={{ position: 'relative', height: win ? 330 : 290, overflow: 'hidden', background: '#121316' }}>
          <svg className="phi" role="img" aria-label={`${L.photoA}: ${name}`} viewBox="0 0 200 220" preserveAspectRatio="xMidYMax meet" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: '92%' }}>
            <circle cx="100" cy="74" r="40" fill={c} fillOpacity=".22" />
            <path d="M18 220 Q22 136 100 128 Q178 136 182 220 Z" fill={c} fillOpacity=".22" />
            <path d="M60 128 L100 168 L140 128" fill="none" stroke={c} strokeOpacity=".5" strokeWidth="2" />
          </svg>
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%', background: 'linear-gradient(to top,#0F1012,rgba(15,16,18,0))' }} />
          <div style={{ position: 'absolute', left: 24, top: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="w" style={{ fontWeight: 500, fontSize: 15, color: win ? 'var(--best)' : 'var(--text2)', background: 'var(--bg)', padding: '4px 8px', borderRadius: 6 }}>P{pos}</span>
            {win && <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--best)' }}>{L.winner}</span>}
          </div>
        </div>
        <div style={{ position: 'relative', marginTop: 'auto', padding: '4px 26px 24px' }}>
          <FitText max={win ? 19 : 17} min={12} style={{ fontWeight: 400, color: 'var(--text2)' }}>{r.first[en]}</FitText>
          <div style={{ marginTop: 2 }}><FitText max={win ? 52 : 40} min={20} className="w" style={{ fontWeight: 600, lineHeight: 1, letterSpacing: '-.035em' }}>{r.last[en]}</FitText></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 14, color: 'var(--text2)' }}><span style={{ width: 8, height: 8, background: c }} />{TEAMS[r.team].name} · #{r.num}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
            <div><div style={{ fontSize: 12, color: 'var(--text3)' }}>{win ? L.tl1 : L.tl}</div><div className="w" style={{ marginTop: 4, fontWeight: 500, fontSize: 22, letterSpacing: '-.02em', color: win ? 'var(--best)' : 'var(--text2)' }}>{win ? r.gap : gapTxt(r.gap)}</div></div>
            <div style={{ textAlign: 'right' }}><div style={{ fontSize: 12, color: 'var(--text3)' }}>{L.pts}</div><div className="w" style={{ marginTop: 4, fontWeight: 600, fontSize: 22, color: c }}>+{r.pts}</div></div>
          </div>
        </div>
      </article>
    )
  }

  const col = { fontSize: 14, color: 'var(--text3)' } as const
  return (
    <div className="page-res">
      <style>{css}</style>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '64px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '28px 48px' }}>
          <div>
            <div className="r1 kicker">{L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '18px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{L.gp1}<br />{L.gp2}</h1>
            <p className="r2" style={{ margin: '16px 0 0', color: 'var(--text2)' }}>Lusail International Circuit · {L.session}</p>
          </div>
          <dl className="r2" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 44px', margin: 0 }}>
            {meta.map(([l, v]) => <div key={l}><dt style={{ fontSize: 12, color: 'var(--text3)' }}>{l}</dt><dd className="w" style={{ margin: '6px 0 0', fontWeight: 600, fontSize: 30, lineHeight: 1, letterSpacing: '-.03em' }}>{v}</dd></div>)}
          </dl>
        </section>

        <section aria-label={L.podium} className="pod" style={{ marginTop: 64, display: 'flex', alignItems: 'flex-end', gap: 16 }}>
          {card(p2nd)}{card(p1)}{card(p3)}
        </section>
        <div className="stp" aria-hidden="true" style={{ display: 'flex', gap: 16 }}>
          <div className="st" style={{ flex: 1, height: 16, background: '#141416', borderRadius: '0 0 8px 8px' }} /><div className="st" style={{ flex: 1, height: 32, background: '#18181B', borderRadius: '0 0 8px 8px' }} /><div className="st" style={{ flex: 1, height: 8, background: '#121214', borderRadius: '0 0 8px 8px' }} />
        </div>

        <section style={{ marginTop: 88 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginBottom: 20 }}>
            <h2 className="h2 w rv" style={{ fontSize: 40 }}>{L.classT}</h2>
            <span style={{ fontSize: 13, color: 'var(--text3)' }}>{L.classS}</span>
          </div>
          <div role="table" aria-label={L.classT} style={{ borderTop: '1px solid var(--text)' }}>
            <div role="row" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--line)', fontSize: 12, color: 'var(--text3)' }}>
              <span role="columnheader" style={{ width: 44 }}>{L.pos}</span><span role="columnheader" style={{ flex: '1 1 220px' }}>{L.driver}</span>
              <span role="columnheader" className="hs" style={{ width: 168 }}>{L.team}</span><span role="columnheader" className="hs" style={{ width: 56, textAlign: 'right' }}>{L.laps}</span>
              <span role="columnheader" style={{ width: 200, textAlign: 'right' }}>{L.gap}</span><span role="columnheader" style={{ width: 48, textAlign: 'right' }}>{L.pts}</span>
            </div>
            {QATAR_RACE.slice(3).map((r) => {
              const nc = r.pos === 'NC', c = TEAMS[r.team].color
              return (
                <div role="row" key={r.num} className="rw rv" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0', borderBottom: '1px solid var(--line)', opacity: nc ? 0.7 : 1 }}>
                  <span role="cell" className="w" style={{ width: 44, fontWeight: 500, fontSize: 17, color: nc ? 'var(--accent)' : 'var(--text3)' }}>{nc ? 'NC' : String(r.pos).padStart(2, '0')}</span>
                  <span role="cell" style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span style={{ flex: 'none', width: 4, height: 32, background: c }} />
                    <span style={{ minWidth: 0 }}><span style={{ fontWeight: 400, color: 'var(--text2)' }}>{r.first[en]}</span> <span className="w" style={{ fontWeight: 500, letterSpacing: '-.01em' }}>{r.last[en]}</span><span style={{ marginLeft: 10, fontSize: 12, color: 'var(--text3)' }}>#{r.num}</span></span>
                  </span>
                  <span role="cell" className="hs" style={{ width: 168, ...col }}>{TEAMS[r.team].name}</span>
                  <span role="cell" className="hs" style={{ width: 56, textAlign: 'right', ...col }}>{r.laps}</span>
                  <span role="cell" style={{ width: 200, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12 }}>
                    <span className="hs" aria-hidden="true" style={{ flex: 1, maxWidth: 112, height: 2, background: 'var(--line)', position: 'relative' }}>
                      <span className="gb" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: typeof r.gap === 'number' ? (r.gap / 60 * 100).toFixed(1) + '%' : '0%', background: c }} />
                    </span>
                    <span style={{ fontSize: 14, color: nc ? 'var(--accent)' : 'var(--text2)', whiteSpace: 'nowrap' }}>{gapTxt(r.gap)}</span>
                  </span>
                  <span role="cell" className="w" style={{ width: 48, textAlign: 'right', fontWeight: 500, fontSize: 15, color: r.pts ? 'var(--text)' : 'var(--text3)' }}>{r.pts ? '+' + r.pts : '—'}</span>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, marginTop: 28 }}>
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>{L.source}</span>
            <Link className="u" href="/calendar" style={{ fontSize: 14, fontWeight: 500 }}>{L.toCal} →</Link>
          </div>
        </section>
      </main>
      <Footer wide short />
    </div>
  )
}
