import { useState } from 'react'
import { Countdown } from '../components/Countdown'
import { Footer, Header } from '../components/Layout'
import { TrackArt } from '../components/TrackArt'
import { CALENDAR, DRIVER_SHORT, langIndex, NEXT_RACE_START, TEAMS, TRACK_PATH, type Round } from '../data/season2026'
import { p2, useReducedMotion } from '../hooks'
import { useLang, useT, type Dict } from '../i18n'
import { Link } from '../router'

type Filter = 'all' | 'done' | 'next' | 'sprint'
const T: Dict<{
  kicker: string; title: string; st: string[]; stripA: string; stripL: string; stripR: string; nextK: string; sess: [string, string][]
  nextCta: string; allRounds: string; filterA: string; f: string[]; sprint: string; winner: string; nextL: string
  cancelled: string; moved: string; empty: string; months: string[]; mon: string[]; movedTo: string; cancelledNote: string
}> = {
  ru: { kicker: 'Сезон 2026', title: 'Календарь', st: ['Этапов', 'Позади', 'Победителей', 'Спринтов'],
    stripA: 'Сезон по этапам в цветах команд-победителей', stripL: 'Раунд 1 · Австралия', stripR: 'Раунд 23 · Абу-Даби',
    nextK: 'Следующий этап · раунд 23 · финал', sess: [['Пт 4 дек', 'Практика 1 · Практика 2'], ['Сб 5 дек', 'Практика 3 · Квалификация'], ['Вс 6 дек', 'Гонка · 58 кругов']],
    nextCta: 'Всё о Гран-при', allRounds: 'Все этапы', filterA: 'Фильтр этапов', f: ['Все', 'Прошедшие', 'Впереди', 'Спринты'],
    sprint: 'Спринт', winner: 'Победитель', nextL: 'Следующий', cancelled: 'Отменён', moved: 'Перенесён', empty: 'Нет этапов по этому фильтру.',
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    mon: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], movedTo: 'перенесён в Сепанг на октябрь', cancelledNote: 'этап отменён' },
  kz: { kicker: '2026 маусымы', title: 'Күнтізбе', st: ['Кезең', 'Өтті', 'Жеңімпаз', 'Спринт'],
    stripA: 'Маусым кезеңдері жеңімпаз командалардың түсімен', stripL: '1-раунд · Австралия', stripR: '23-раунд · Абу-Даби',
    nextK: 'Келесі кезең · 23-раунд · финал', sess: [['Жм 4 жел', '1-жаттығу · 2-жаттығу'], ['Сн 5 жел', '3-жаттығу · Іріктеу'], ['Жс 6 жел', 'Жарыс · 58 айналым']],
    nextCta: 'Гран-при туралы', allRounds: 'Барлық кезеңдер', filterA: 'Кезең сүзгісі', f: ['Барлығы', 'Өткен', 'Алда', 'Спринттер'],
    sprint: 'Спринт', winner: 'Жеңімпаз', nextL: 'Келесі', cancelled: 'Тоқтатылды', moved: 'Ауыстырылды', empty: 'Бұл сүзгі бойынша кезең жоқ.',
    months: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
    mon: ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'], movedTo: 'қазанда Сепангқа ауыстырылды', cancelledNote: 'кезең тоқтатылды' },
  en: { kicker: 'Season 2026', title: 'Calendar', st: ['Rounds', 'Completed', 'Winners', 'Sprints'],
    stripA: 'The season round by round, in the winning team’s colour', stripL: 'Round 1 · Australia', stripR: 'Round 23 · Abu Dhabi',
    nextK: 'Next up · round 23 · finale', sess: [['Fri 4 Dec', 'Practice 1 · Practice 2'], ['Sat 5 Dec', 'Practice 3 · Qualifying'], ['Sun 6 Dec', 'Race · 58 laps']],
    nextCta: 'Grand Prix guide', allRounds: 'All rounds', filterA: 'Filter rounds', f: ['All', 'Completed', 'Upcoming', 'Sprints'],
    sprint: 'Sprint', winner: 'Winner', nextL: 'Next', cancelled: 'Cancelled', moved: 'Moved', empty: 'No rounds match this filter.',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], movedTo: 'moved to Sepang in October', cancelledNote: 'round cancelled' },
}

const css = `
.page-cal .ht{font-size:120px}
@media (max-width:820px){.page-cal .ht{font-size:40px!important}.page-cal .h2{font-size:34px!important}.page-cal .nb{padding:28px 20px!important}
.page-cal .na{min-height:240px!important}.page-cal .rn{font-size:19px!important}.page-cal .sg{gap:3px!important}}`

const counted = (r: Round) => r.status === 'done' || r.status === 'next'
const FILTERS: [Filter, (r: Round) => boolean][] = [
  ['all', () => true], ['done', (r) => r.status === 'done'], ['next', (r) => r.status === 'next'], ['sprint', (r) => r.sprint],
]

export default function Calendar() {
  const L = useT(T)
  const { lang } = useLang()
  const li = langIndex(lang)
  const reduce = useReducedMotion()
  const [filter, setFilter] = useState<Filter>('all')

  let n = 0
  const races = CALENDAR.map((r) => {
    if (counted(r)) n++
    const fm = r.firstDay > r.raceDay ? r.month - 1 : r.month
    const dates = fm === r.month ? `${p2(r.firstDay)}–${p2(r.raceDay)} ${L.mon[r.month]}` : `${p2(r.firstDay)} ${L.mon[fm]} – ${p2(r.raceDay)} ${L.mon[r.month]}`
    const t = r.team ? TEAMS[r.team] : null
    let wl = L.winner, winner = r.winner ? DRIVER_SHORT[r.winner][li] : '', team = t?.name ?? '', tc = t?.color ?? '#26272B', wc = 'var(--text)'
    if (r.status === 'next') { wl = L.nextL; winner = L.sess[2][0]; team = ''; tc = 'var(--accent)'; wc = 'var(--accent)' }
    if (r.status === 'moved') { wl = L.moved; winner = L.movedTo; team = ''; wc = 'var(--text3)' }
    if (r.status === 'cancelled') { wl = L.cancelled; winner = L.cancelledNote; team = ''; wc = 'var(--text3)' }
    const href = r.status === 'next' ? '/' : r.slug ? '/results' : undefined
    return { r, round: counted(r) ? 'R' + p2(n) : '—', dates, name: r.name[li], wl, winner, team, tc, wc, href }
  })
  const done = races.filter((x) => x.r.status === 'done')
  const real = races.filter((x) => counted(x.r))
  const stats = [real.length, done.length, new Set(CALENDAR.filter((r) => r.winner).map((r) => r.winner)).size, real.filter((x) => x.r.sprint).length]
  const fn = FILTERS.find(([id]) => id === filter)![1]
  const shown = races.filter((x) => fn(x.r))
  const next = races[races.length - 1]

  return (
    <div className="page-cal">
      <style>{css}</style>
      <Header />
      <main className="wrap">
        <section style={{ padding: '88px 0 0', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '40px 64px' }}>
          <div>
            <div className="r1 kicker">{L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '22px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{L.title}</h1>
          </div>
          <dl className="r3" style={{ display: 'flex', flexWrap: 'wrap', gap: '24px 48px', margin: 0 }}>
            {stats.map((v, i) => (
              <div key={i}><dt style={{ fontSize: 12, color: 'var(--text3)' }}>{L.st[i]}</dt><dd className="w" style={{ margin: '6px 0 0', fontWeight: 600, fontSize: 44, lineHeight: 1, letterSpacing: '-.04em' }}>{v}</dd></div>
            ))}
          </dl>
        </section>

        {/* полоса сезона: столбик на этап в цвете команды-победителя */}
        <section aria-label={L.stripA} style={{ padding: '56px 0 0' }}>
          <div className="sg" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 84 }}>
            {real.map((x, i) => {
              const nx = x.r.status === 'next'
              return <span key={i} className="bar gw" title={`${x.round} · ${x.name}${x.winner ? ' — ' + x.winner : ''}`}
                style={{ flex: 1, height: nx ? '100%' : '70%', background: nx ? 'transparent' : x.tc, border: nx ? '1.5px dashed #E10600' : 0, animationDelay: (i * 0.03).toFixed(2) + 's' }} />
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginTop: 12, fontSize: 12, color: 'var(--text3)' }}><span>{L.stripL}</span><span>{L.stripR}</span></div>
        </section>

        {/* следующий этап */}
        <section aria-label={L.nextK} style={{ marginTop: 72, position: 'relative', overflow: 'hidden', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--r-block)', display: 'flex', flexWrap: 'wrap' }}>
          <div className="nb" style={{ flex: '1 1 440px', padding: '48px 48px 44px', position: 'relative', zIndex: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, fontWeight: 500, color: 'var(--accent)' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--accent)' }} />{L.nextK}</div>
            <h2 className="h2 w" style={{ marginTop: 18, fontSize: 64, lineHeight: 0.92, letterSpacing: '-.04em' }}>{next.name}</h2>
            <div style={{ marginTop: 12, fontSize: 16, color: 'var(--text2)' }}>{next.r.circuit} · {next.dates}</div>
            <div style={{ marginTop: 40 }}><Countdown to={NEXT_RACE_START} size={44} /></div>
            <div style={{ marginTop: 40, borderTop: '1px solid var(--line2)' }}>
              {L.sess.map(([d, s], i) => (
                <div key={d} style={{ display: 'flex', gap: 24, padding: '14px 0', borderBottom: '1px solid var(--line)', fontSize: 15 }}>
                  <span style={{ width: 96, color: 'var(--text3)', fontSize: 12, paddingTop: 2 }}>{d}</span>
                  <span style={{ color: i === 2 ? 'var(--text)' : 'var(--text2)' }}>{s}</span>
                </div>
              ))}
            </div>
            <Link href="/" className="btn" style={{ height: 52, padding: '0 26px', marginTop: 32 }}>{L.nextCta} <span aria-hidden="true">→</span></Link>
          </div>
          <div className="na" aria-hidden="true" style={{ flex: '1 1 420px', minHeight: 420, position: 'relative' }}>
            <TrackArt d={TRACK_PATH} cars={false} playing={!reduce} road="#24252A" preserve="xMidYMid meet" style={{ position: 'absolute', inset: 24, width: 'calc(100% - 48px)', height: 'calc(100% - 48px)' }} />
          </div>
        </section>

        {/* фильтры */}
        <section style={{ marginTop: 104, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24 }}>
          <h2 className="h2 w" style={{ fontSize: 44 }}>{L.allRounds}</h2>
          <div role="group" aria-label={L.filterA} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 28px' }}>
            {FILTERS.map(([id, f], i) => {
              const on = filter === id
              const cnt = races.filter((x) => (id === 'all' ? counted(x.r) : f(x.r))).length
              return (
                <button key={id} onClick={() => setFilter(id)} aria-pressed={on} style={{ position: 'relative', height: 44, padding: 0, border: 0, background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: '500 14px var(--font)', cursor: 'pointer', transition: 'color .3s' }}>
                  {L.f[i]} <span style={{ color: 'var(--text3)', fontSize: 12 }}>{cnt}</span>
                  <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 8, height: 1, background: 'var(--accent)', transform: `scaleX(${on ? 1 : 0})`, transformOrigin: 'left', transition: 'transform .4s var(--ease)' }} />
                </button>
              )
            })}
          </div>
        </section>

        {/* список по месяцам */}
        <section style={{ marginTop: 24, borderTop: '1px solid var(--text)' }}>
          {shown.map((x, i) => {
            const newMonth = i === 0 || shown[i - 1].r.month !== x.r.month
            const ok = counted(x.r)
            const body = (
              <>
                <span className="w" style={{ width: 56, fontWeight: 500, fontSize: 15, color: x.r.status === 'next' ? 'var(--accent)' : 'var(--text3)' }}>{x.round}</span>
                <span style={{ width: 116, fontSize: 13, color: 'var(--text2)' }}>{x.dates}</span>
                <span style={{ flex: '1 1 300px', minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 14px' }}>
                    <span className="w rn" style={{ fontWeight: 600, fontSize: 26, lineHeight: 1.05, letterSpacing: '-.025em', textDecoration: ok ? 'none' : 'line-through' }}>{x.name}</span>
                    {x.r.sprint && <span style={{ fontSize: 12, color: 'var(--text3)' }}>{L.sprint}</span>}
                  </span>
                  <span style={{ display: 'block', marginTop: 4, fontSize: 14, color: 'var(--text3)' }}>{x.r.circuit}</span>
                </span>
                <span style={{ flex: '0 1 280px', minWidth: 200, display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ width: 4, height: 32, background: x.tc }} />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--text3)' }}>{x.wl}</span>
                    <span style={{ display: 'block', fontWeight: 600, fontSize: 15, color: x.wc }}>{x.winner} <span style={{ fontWeight: 400, color: 'var(--text3)' }}>{x.team}</span></span>
                  </span>
                </span>
                <span className="arr" aria-hidden="true" style={{ width: 24, color: 'var(--text3)', fontSize: 18 }}>{x.href ? '→' : ''}</span>
              </>
            )
            const rowStyle = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 28px', padding: '22px 16px 22px 0', borderBottom: '1px solid var(--line)', opacity: ok ? 1 : 0.55 } as const
            return (
              <div key={x.name + i}>
                {newMonth && <div className="rv w" style={{ padding: '36px 0 12px', fontWeight: 500, fontSize: 13, color: 'var(--text3)' }}>{L.months[x.r.month]}</div>}
                {x.href ? <Link className="row rv" href={x.href} style={rowStyle}>{body}</Link> : <div className="rv" style={rowStyle}>{body}</div>}
              </div>
            )
          })}
          {!shown.length && <p style={{ padding: '48px 0', color: 'var(--text3)' }}>{L.empty}</p>}
        </section>
      </main>
      <Footer />
    </div>
  )
}
