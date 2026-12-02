/* Аналитика по макету: KPI с дельтами, линия по дням с метками гонок, страницы, источники, устройства, часы, воронка.
   Сервер отдаёт сырые цифры (analytics.services.report), подписи и проценты считаем здесь. */
import { useState, type KeyboardEvent, type MouseEvent } from 'react'
import { admin, type Report } from '../api'
import { CALENDAR } from '../data/season2026'
import { Empty, Head, LoadError, WD, dayLabel, num, plural, useLoad } from './ui'

const PAGES: Record<string, string> = { '/': 'Главная', '/telemetry': 'Телеметрия', '/results': 'Результаты', '/replays': 'Повторы', '/calendar': 'Календарь', '/shop': 'Магазин', '/login': 'Вход' }
const DEV: Record<string, string> = { phone: 'Телефон', desktop: 'Компьютер', tablet: 'Планшет' }
const LNG: Record<string, string> = { ru: 'Русский', kz: 'Қазақша', en: 'English' }
const SPC = ['#F2F2F0', '#8E8E8A', '#3A3B40']
const RACES = new Map<string, string>(CALENDAR.filter((r) => r.status !== 'cancelled' && r.status !== 'moved')
  .map((r) => [`2026-${String(r.month + 1).padStart(2, '0')}-${String(r.raceDay).padStart(2, '0')}`, r.name[0]] as const))

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
function delta(a: number, b: number) {
  if (!b) return { d: '', dc: 'var(--text3)' } // не с чем сравнивать
  const x = Math.round((a / b - 1) * 100)
  return { d: (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x) + '%', dc: x > 0 ? '#39D98A' : x < 0 ? '#E5484D' : 'var(--text3)' }
}
const nice = (x: number) => { const e = Math.pow(10, Math.floor(Math.log10(Math.max(1, x)))); return [1, 2, 2.5, 5, 10].map((s) => s * e).find((s) => s >= x) ?? 10 * e }
const wd = (iso: string) => WD[new Date(iso + 'T12:00:00Z').getUTCDay()]

export default function Analytics() {
  const [days, setDays] = useState(30)
  const { data, err, reload } = useLoad(() => admin.analytics(days), [days])
  const range = data ? dayLabel(data.start) + ' — ' + dayLabel(data.end) + ' ' + data.end.slice(0, 4) : 'Посещаемость сайта'
  const periods = (
    <div role="group" aria-label="Период" className="segs">
      {[7, 30, 90].map((n) => <button key={n} onClick={() => setDays(n)} aria-pressed={days === n} className={days === n ? 'on' : ''}>{n} дней</button>)}
    </div>
  )
  return (
    <div className="in">
      <Head kicker={range} title="Аналитика" action={periods} />
      {err && <LoadError retry={reload} />}
      {data && data.days === days && <Body r={data} />}
    </div>
  )
}

function Body({ r }: { r: Report }) {
  const per = 'к прошлым ' + r.days + ' дням'
  const ppv = r.visitors ? r.pageviews / r.visitors : 0, pppv = r.prev_visitors ? r.prev_pageviews / r.prev_visitors : 0
  const dpp = Math.round((ppv - pppv) * 10) / 10
  const comma = (x: number) => x.toFixed(1).replace('.', ',')
  const kpis = [
    { l: 'Посетители', v: num(r.visitors), ...delta(r.visitors, r.prev_visitors), s: per },
    { l: 'Просмотры страниц', v: num(r.pageviews), ...delta(r.pageviews, r.prev_pageviews), s: per },
    { l: 'Страниц за визит', v: comma(ppv), d: r.prev_visitors ? (dpp > 0 ? '+' : dpp < 0 ? '−' : '±') + comma(Math.abs(dpp)) : '', dc: dpp > 0 ? '#39D98A' : dpp < 0 ? '#E5484D' : 'var(--text3)', s: per },
    { l: 'Сейчас на сайте', v: num(r.live), d: '', dc: '', s: 'за последние 5 минут', live: true },
  ]
  const maxPage = r.pages[0]?.pageviews ?? 1
  const maxSrc = r.sources[0]?.visitors ?? 1
  const maxH = Math.max(1, ...r.hours), peak = r.hours.indexOf(maxH)
  const split = (t: string, rec: Record<string, number>, names: Record<string, string>) => {
    const tot = Object.values(rec).reduce((a, b) => a + b, 0)
    return { t, parts: Object.entries(rec).sort((a, b) => b[1] - a[1]).map(([k, v], i) => ({ l: names[k] ?? k, w: pct(v, tot) + '%', c: SPC[Math.min(i, 2)] })) }
  }
  const f = r.funnel
  const funnel = [
    ['Зашли в магазин', f.shop, 'из ' + num(r.visitors) + ' посетителей'],
    ['Добавили в корзину', f.cart, pct(f.cart, f.shop) + '% от зашедших'],
    ['Оформили заказ', f.orders, pct(f.orders, f.cart) + '% от добавивших'],
  ] as const

  return <>
    <div className="kpis">
      {kpis.map((k) => (
        <div key={k.l} className="acard">
          <div className="t2" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>{k.live && <span aria-hidden="true" className="dot-live" />}{k.l}</div>
          <div className="w kpi" aria-live={k.live ? 'polite' : undefined}>{k.v}</div>
          <div className="label" style={{ marginTop: 8 }}>{k.d && <span style={{ color: k.dc, fontWeight: 500 }}>{k.d} </span>}{k.d || k.live ? k.s : 'прошлый период пустой'}</div>
        </div>
      ))}
    </div>

    {r.pageviews === 0 ? (
      <section className="acard" style={{ marginTop: 12 }}><Empty>За этот период просмотров нет. Откройте сайт в другом браузере (не под админом) — визит появится здесь через секунду.</Empty></section>
    ) : <LineChart r={r} />}

    <div className="flexrow">
      <section aria-label="Популярные страницы" className="acard" style={{ flex: '2 1 560px', minWidth: 0 }}>
        <div className="card-h"><h2>Популярные страницы</h2><span className="label">доля от всех просмотров</span></div>
        {r.pages.length ? (
          <div style={{ overflow: 'auto', marginTop: 8 }}>
            <table className="tbl tight" style={{ minWidth: 520 }}>
              <thead><tr><th>Страница</th><th className="num">Просмотры</th><th className="num">Посетители</th><th style={{ paddingLeft: 24, width: 180 }}>Доля</th></tr></thead>
              <tbody>
                {r.pages.map((p, i) => (
                  <tr key={p.path} className="arow">
                    <td><span style={{ display: 'block' }}>{PAGES[p.path] ?? p.path}</span><span className="label">{p.path}</span></td>
                    <td className="num" style={{ fontWeight: 500 }}>{num(p.pageviews)}</td><td className="num t2">{num(p.visitors)}</td>
                    <td style={{ paddingLeft: 24 }}><Share w={(p.pageviews / maxPage) * 100} c={i ? '#5A5B60' : 'var(--text)'} i={i} label={pct(p.pageviews, r.pageviews) + '%'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>Пока пусто</Empty>}
      </section>
      <section aria-label="Что смотрят в телеметрии" className="acard" style={{ flex: '1 1 280px' }}>
        <h2 className="h2s">Что смотрят в телеметрии</h2>
        <p className="label" style={{ margin: '4px 0 8px' }}>Открытия сессий за период</p>
        <Empty>Появится вместе с настоящими сессиями FastF1 (этап M1). Сейчас телеметрия на демо-данных.</Empty>
      </section>
    </div>

    <div className="grid3">
      <section aria-label="Откуда приходят" className="acard">
        <h2 className="h2s" style={{ marginBottom: 8 }}>Откуда приходят</h2>
        {r.sources.length ? r.sources.map((s, i) => (
          <div key={s.label} style={{ padding: '8px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{s.label}</span><span className="t2">{num(s.visitors)}</span></div>
            <div className="track6"><span className="bx" style={{ width: (s.visitors / maxSrc) * 100 + '%', background: i ? '#5A5B60' : 'var(--text)', animationDelay: i * 0.04 + 's' }} /></div>
          </div>
        )) : <Empty>Пока пусто</Empty>}
      </section>
      <section aria-label="Устройства и язык" className="acard">
        {[split('Устройства', r.devices, DEV), split('Язык сайта', r.langs, LNG)].map((g) => (
          <div key={g.t} style={{ marginBottom: 24 }}>
            <h2 className="h2s">{g.t}</h2>
            {g.parts.length ? <>
              <div aria-hidden="true" style={{ display: 'flex', gap: 2, height: 12, marginTop: 12 }}>{g.parts.map((p) => <span key={p.l} className="bx" style={{ width: p.w, background: p.c, borderRadius: 3 }} />)}</div>
              <ul className="legend">{g.parts.map((p) => <li key={p.l}><span style={{ background: p.c }} /><span style={{ flex: 1 }}>{p.l}</span><b>{p.w}</b></li>)}</ul>
            </> : <Empty>Пока пусто</Empty>}
          </div>
        ))}
      </section>
      <section aria-label="Активность по часам" className="acard">
        <div className="card-h"><h2>По часам</h2><span className="label">время Астаны</span></div>
        <p className="label" style={{ margin: '4px 0 0' }}>{r.pageviews ? 'Пик в ' + String(peak).padStart(2, '0') + ':00' : 'Пока пусто'}</p>
        <div className="hours">
          {r.hours.map((h, i) => <span key={i} className="br" title={String(i).padStart(2, '0') + ':00 — ' + num(h) + ' ' + plural(h, ['просмотр', 'просмотра', 'просмотров'])}
            style={{ height: (h / maxH) * 100 + '%', minHeight: 2, background: h === maxH && h ? 'var(--text)' : 'var(--line3)', animationDelay: i * 0.02 + 's' }} />)}
        </div>
        <div aria-hidden="true" className="hours-x"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      </section>
    </div>

    <section aria-label="Магазин: путь к заказу" className="acard" style={{ marginTop: 12 }}>
      <div className="card-h"><h2>Магазин: путь к заказу</h2><span className="label">без оплаты, демо</span></div>
      <ol className="funnel">
        {funnel.map(([l, v, s]) => (
          <li key={l}><div className="t2" style={{ fontSize: 13 }}>{l}</div><div className="w" style={{ marginTop: 8, fontWeight: 600, fontSize: 24, lineHeight: 1 }}>{num(v)}</div>
            <div className="track6" style={{ marginTop: 12 }}><span className="bx" style={{ width: pct(v, Math.max(1, f.shop)) + '%', background: 'var(--text)' }} /></div><div className="label" style={{ marginTop: 8 }}>{s}</div></li>
        ))}
      </ol>
    </section>
    <p className="label" style={{ margin: '16px 0 0', maxWidth: 760 }}>
      Считаем без cookies: посетитель — это хэш IP и браузера с солью, которая меняется раз в сутки. Сами IP не храним. Поэтому один человек в разные дни считается заново, а боты и заходы сотрудников отсеиваются.
    </p>
  </>
}

const Share = ({ w, c, i, label }: { w: number; c: string; i: number; label: string }) => (
  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <span className="track6" style={{ flex: 1, marginTop: 0 }}><span className="bx" style={{ width: w + '%', background: c, animationDelay: i * 0.04 + 's' }} /></span>
    <span className="t2" style={{ width: 36, textAlign: 'right', fontSize: 12 }}>{label}</span>
  </span>
)

function LineChart({ r }: { r: Report }) {
  const [key, setKey] = useState<'visitors' | 'pageviews'>('visitors')
  const [hov, setHov] = useState<number | null>(null)
  const S = r.series, N = S.length
  const vals = S.map((d) => d[key]), m = Math.max(...vals), mi = vals.indexOf(m)
  const ymax = nice(m * 1.1)
  const X = (i: number) => (N === 1 ? 500 : (i / (N - 1)) * 1000), Y = (v: number) => 1000 - (v / ymax) * 1000
  const line = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')
  const word: [string, string, string] = key === 'visitors' ? ['посетитель', 'посетителя', 'посетителей'] : ['просмотр', 'просмотра', 'просмотров']
  const name = key === 'visitors' ? 'Посетители' : 'Просмотры'
  const xc = N === 7 ? 7 : 6
  const xt = Array.from({ length: xc }, (_, j) => Math.round((j * (N - 1)) / (xc - 1)))
  const races = S.map((d, i) => (RACES.has(d.date) ? { i, l: RACES.get(d.date)! } : null)).filter((x) => x !== null)
  const h = hov == null ? null : Math.min(hov, N - 1)
  const hd = h == null ? null : { date: wd(S[h].date) + ', ' + dayLabel(S[h].date), val: num(vals[h]) + ' ' + plural(vals[h], word), race: RACES.get(S[h].date) }
  const go = (i: number) => setHov(Math.max(0, Math.min(N - 1, i)))
  const move = (e: MouseEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); go(Math.round(((e.clientX - b.left) / b.width) * (N - 1))) }
  const key_ = (e: KeyboardEvent) => {
    const c = hov ?? N - 1, mv = ({ ArrowLeft: c - 1, ArrowRight: c + 1, Home: 0, End: N - 1 } as Record<string, number>)[e.key]
    if (mv != null) { e.preventDefault(); go(mv) }
  }

  return (
    <section aria-label={name + ' по дням, пик ' + num(m) + ' — ' + dayLabel(S[mi].date)} className="acard" style={{ marginTop: 12 }}>
      <div className="card-h" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h2>{name} по дням</h2>
        <div role="group" aria-label="Показатель" style={{ display: 'flex', gap: 20 }}>
          {(['visitors', 'pageviews'] as const).map((k) => <button key={k} onClick={() => setKey(k)} aria-pressed={key === k} className={'tab' + (key === k ? ' on' : '')}>{k === 'visitors' ? 'Посетители' : 'Просмотры'}</button>)}
        </div>
      </div>
      <div style={{ position: 'relative', height: 280, marginTop: 12 }}>
        <div className="plot">
          {[0, 0.25, 0.5, 0.75, 1].map((fr) => <span key={fr} aria-hidden="true"><span className="gl" style={{ top: 100 - fr * 100 + '%' }} /><span className="yl" style={{ top: 100 - fr * 100 + '%' }}>{num(Math.round(ymax * fr))}</span></span>)}
          {races.map((x) => { const right = X(x.i) > 900; return <span key={x.i} aria-hidden="true" className="race" style={{ left: X(x.i) / 10 + '%' }}><span style={right ? { right: 4 } : { left: 4 }}>{x.l}</span></span> })}
          <svg className="wp" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
            <path d={line + 'L1000 1000L0 1000Z'} fill="rgba(242,242,240,.06)" />
            <path d={line} fill="none" stroke="#F2F2F0" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {h != null && hd && <>
            <span aria-hidden="true" className="hv-line" style={{ left: X(h) / 10 + '%' }} />
            <span aria-hidden="true" className="hv-dot" style={{ left: X(h) / 10 + '%', top: (Y(vals[h]) / 10).toFixed(2) + '%' }} />
            <span className="hv-tip" style={{ left: X(h) / 10 + '%', transform: X(h) > 650 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}>
              <span className="label" style={{ display: 'block' }}>{hd.date}</span><span style={{ display: 'block', fontWeight: 500 }}>{hd.val}</span>
              {hd.race && <span className="t2" style={{ display: 'block', fontSize: 12 }}>Гонка · {hd.race}</span>}
            </span>
          </>}
          <div className="hc" tabIndex={0} role="img" onMouseMove={move} onMouseLeave={() => setHov(null)} onFocus={() => hov == null && go(N - 1)} onBlur={() => setHov(null)} onKeyDown={key_}
            aria-label={hd ? hd.date + ': ' + hd.val + (hd.race ? ', гонка ' + hd.race : '') : 'График по дням. Стрелки влево и вправо — переход по дням'} />
          {xt.map((i, j) => <span key={j} aria-hidden="true" className="xl" style={{ left: X(i) / 10 + '%', transform: j === 0 ? 'none' : j === xc - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{dayLabel(S[i].date)}</span>)}
        </div>
      </div>
      <details style={{ marginTop: 8 }}><summary className="t2" style={{ cursor: 'pointer', fontSize: 13, padding: '4px 0' }}>Данные таблицей</summary>
        <div style={{ maxHeight: 240, overflow: 'auto', marginTop: 8 }}>
          <table className="tbl tight" style={{ fontSize: 13 }}>
            <thead><tr><th>День</th><th className="num">Посетители</th><th className="num">Просмотры</th><th style={{ paddingLeft: 24 }}>Гонка</th></tr></thead>
            <tbody>{S.map((d) => <tr key={d.date}><td className="t2">{wd(d.date)}, {dayLabel(d.date)}</td><td className="num">{num(d.visitors)}</td><td className="num">{num(d.pageviews)}</td><td className="t2" style={{ paddingLeft: 24 }}>{RACES.get(d.date) ?? ''}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
