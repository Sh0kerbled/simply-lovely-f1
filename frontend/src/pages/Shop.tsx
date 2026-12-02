import { useState } from 'react'
import type { Product } from '../api'
import { Footer, Header } from '../components/Layout'
import { TEAMS } from '../data/season2026'
import { useT } from '../i18n'
import { useShop } from '../shop/ShopContext'
import { iconOf, shopT } from '../shop/strings'

type Cat = 'all' | Product['category']
type Band = 'all' | 'lo' | 'mid' | 'hi'
type Sort = 'pop' | 'asc' | 'desc'
const SHOP_TEAMS: Product['team'][] = ['MER', 'FER', 'MCL', 'RBR', 'AST', 'WIL', 'VCARB', 'ALP']
const CATS: Cat[] = ['all', 'cap', 'tee', 'polo', 'hoodie', 'jacket', 'acc']
const BANDS: Band[] = ['all', 'lo', 'mid', 'hi']
const inBand = (b: Band, usd: number) => b === 'all' || (b === 'lo' && usd < 60) || (b === 'mid' && usd >= 60 && usd <= 120) || (b === 'hi' && usd > 120)

const css = `.page-shop .ht{font-size:100px}@media (max-width:820px){.page-shop .ht{font-size:48px!important}}`
const label = { fontSize: 12, color: 'var(--text3)' } as const

export default function Shop() {
  const L = useT(shopT)
  const s = useShop()
  const [team, setTeam] = useState<'all' | Product['team']>('all')
  const [cat, setCat] = useState<Cat>('all')
  const [band, setBand] = useState<Band>('all')
  const [sort, setSort] = useState<Sort>('pop')
  const [sheet, setSheet] = useState(false)

  const all = s.catalog?.results ?? []
  const price = (p: Product) => Number(p.price)
  // счётчики у фильтров учитывают остальные выбранные фильтры
  const forTeams = all.filter((p) => inBand(band, price(p)) && (cat === 'all' || p.category === cat))
  const forCats = all.filter((p) => inBand(band, price(p)) && (team === 'all' || p.team === team))
  let items = forCats.filter((p) => cat === 'all' || p.category === cat)
  if (sort === 'asc') items = [...items].sort((a, b) => price(a) - price(b))
  if (sort === 'desc') items = [...items].sort((a, b) => price(b) - price(a))
  const nf = (cat !== 'all' ? 1 : 0) + (band !== 'all' ? 1 : 0)
  const filtered = team !== 'all' || nf > 0
  const clear = () => { setTeam('all'); setCat('all'); setBand('all') }
  const inCart = (sku: string) => s.lines.filter((l) => l.sku === sku).reduce((n, l) => n + l.q, 0)

  const optBtn = (on: boolean, bold = true) => ({ display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: 0, border: 0, borderBottom: '1px solid #141416', background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: `${on && bold ? 600 : 400} 14px var(--font)`, cursor: 'pointer', textAlign: 'left', transition: 'color .25s' } as const)
  const dot = (on: boolean) => <span style={{ width: 8, height: 8, borderRadius: 4, background: on ? 'var(--text)' : 'transparent' }} />
  const pill = (on: boolean) => ({ height: 40, padding: '0 14px', border: `1px solid ${on ? 'var(--text)' : 'var(--line3)'}`, background: on ? 'var(--text)' : 'transparent', color: on ? 'var(--bg)' : 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' } as const)

  return (
    <div className="page-shop">
      <style>{css}</style>
      <Header wide />
      <main className="wrap wrap-wide">
        <section style={{ padding: '64px 0 0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '28px 48px' }}>
          <div>
            <div className="r1 kicker">{L.kicker}</div>
            <h1 className="ht w r2" style={{ margin: '18px 0 0', fontWeight: 600, lineHeight: 0.9, letterSpacing: '-.04em' }}>{L.title}</h1>
            <p className="r2" style={{ margin: '20px 0 0', maxWidth: 520, color: 'var(--text2)', fontWeight: 400 }}>{L.lead}</p>
          </div>
          <div className="r2" style={{ textAlign: 'right' }}>
            <div role="group" aria-label={L.curA} style={{ display: 'inline-flex', border: '1px solid var(--line2)' }}>
              {(['kzt', 'usd'] as const).map((k) => {
                const on = s.currency === k
                return <button key={k} onClick={() => s.setCurrency(k)} aria-pressed={on} style={{ width: 64, height: 44, border: 0, background: on ? 'var(--text)' : 'transparent', color: on ? 'var(--bg)' : 'var(--text2)', font: '500 14px var(--font)', cursor: 'pointer', transition: 'background .25s,color .25s' }}>{k === 'kzt' ? '₸' : '$'}</button>
              })}
            </div>
            {s.catalog && <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text3)' }}>{L.rate(s.catalog.rate.kzt_per_usd, s.catalog.rate.date)}</div>}
          </div>
        </section>

        {/* команды */}
        <section className="lb" aria-label={L.teamsA} style={{ marginTop: 44, borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)', display: 'flex', flexWrap: 'wrap', gap: '0 30px', padding: '4px 0' }}>
          {(['all', ...SHOP_TEAMS] as const).map((k) => {
            const on = team === k
            const n = forTeams.filter((p) => k === 'all' || p.team === k).length
            return (
              <button key={k} className="opt" onClick={() => setTeam(k)} aria-pressed={on} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 10, height: 52, padding: 0, border: 0, background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: '500 14px var(--font)', cursor: 'pointer', transition: 'color .25s' }}>
                <span style={{ width: 4, height: 16, background: k === 'all' ? 'var(--line3)' : TEAMS[k].color }} />{k === 'all' ? L.all : TEAMS[k].name} <span style={{ fontSize: 12, color: 'var(--text3)' }}>{n}</span>
                <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'var(--accent)', transform: `scaleX(${on ? 1 : 0})`, transformOrigin: 'left', transition: 'transform .4s var(--ease)' }} />
              </button>
            )
          })}
        </section>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '40px 48px', marginTop: 40, alignItems: 'flex-start' }}>
          {/* фильтры (desktop) */}
          <aside className="hm" style={{ flex: '0 1 220px', minWidth: 200 }}>
            <div style={label}>{L.cat}</div>
            <div role="group" aria-label={L.cat} style={{ marginTop: 12, display: 'flex', flexDirection: 'column' }}>
              {CATS.map((k) => (
                <button key={k} className="opt" onClick={() => setCat(k)} aria-pressed={cat === k} style={{ ...optBtn(cat === k), justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{dot(cat === k)}{L.cats[k]}</span>
                  <span style={{ fontSize: 12, color: 'var(--text3)' }}>{forCats.filter((p) => k === 'all' || p.category === k).length}</span>
                </button>
              ))}
            </div>
            <div style={{ ...label, marginTop: 36 }}>{L.price}</div>
            <div role="group" aria-label={L.price} style={{ marginTop: 12, display: 'flex', flexDirection: 'column' }}>
              {BANDS.map((k) => <button key={k} className="opt" onClick={() => setBand(k)} aria-pressed={band === k} style={optBtn(band === k)}>{dot(band === k)}{L.prices[k]}</button>)}
            </div>
            {filtered && <button className="u" onClick={clear} style={{ marginTop: 22, height: 40, padding: 0, border: 0, background: 'transparent', color: 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>{L.clear}</button>}
            <p style={{ margin: '36px 0 0', fontSize: 12, lineHeight: 1.6, color: 'var(--text3)' }}>{L.source}</p>
          </aside>

          {/* каталог */}
          <section aria-label={L.catalog} style={{ flex: '1 1 640px', minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px 16px', paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
              <span role="status" style={{ fontSize: 14, color: 'var(--text2)' }}>{s.status === 'ready' ? L.found(items.length) : s.status === 'loading' ? L.loading : ''}</span>
              <button className="mb" onClick={() => setSheet(true)} aria-expanded={sheet} style={{ height: 40, padding: '0 14px', border: '1px solid var(--line3)', background: 'transparent', color: 'var(--text)', fontWeight: 500, fontSize: 14, alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12"><path d="M0 2H16M3 6H13M6 10H10" stroke="currentColor" strokeWidth="1.5" /></svg>{L.filters}<span style={{ fontSize: 12, color: nf ? 'var(--text)' : 'var(--text3)' }}>{nf ? '· ' + nf : ''}</span>
              </button>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text3)' }}>{L.sort}
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ height: 40, padding: '0 12px', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--line2)', font: '500 14px var(--font)' }}>
                  {(['pop', 'asc', 'desc'] as const).map((k) => <option key={k} value={k}>{L.sorts[k]}</option>)}
                </select>
              </label>
            </div>

            {s.status === 'error' && (
              <div style={{ padding: '64px 0', color: 'var(--text3)' }}>
                <p style={{ margin: 0 }}>{L.loadErr}</p>
                <button className="btn-ghost" onClick={s.load} style={{ height: 44, marginTop: 16 }}>{L.retry}</button>
              </div>
            )}

            <div className="pg shop-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: '40px 20px', marginTop: 28 }}>
              {items.map((p, i) => {
                const t = TEAMS[p.team], q = inCart(p.sku)
                return (
                  <article key={p.sku} className="prod in" style={{ display: 'flex', flexDirection: 'column', animationDelay: (Math.min(i, 8) * 0.04).toFixed(2) + 's' }}>
                    <div style={{ position: 'relative', aspectRatio: '4/5', overflow: 'hidden', background: '#111114', borderRadius: 'var(--r-card)' }}>
                      <div className="pi" aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg viewBox="0 0 64 64" style={{ width: '44%', height: 'auto' }}><path d={iconOf(p.sku, p.category)} fill="none" stroke="#8E8E8A" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" /></svg>
                      </div>
                      <span style={{ position: 'absolute', left: 16, top: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text2)' }}><span style={{ width: 4, height: 12, background: t.color }} />{t.name}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginTop: 16 }}>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{p.name}</h3>
                      <span className="w" style={{ fontWeight: 500, fontSize: 17, whiteSpace: 'nowrap' }}>{s.money(price(p))}</span>
                    </div>
                    <span style={{ marginTop: 4, fontSize: 13, color: 'var(--text3)' }}>{L.cats[p.category]}</span>
                    {!p.in_stock ? (
                      <span style={{ marginTop: 14, fontSize: 14, color: 'var(--text3)' }}>{L.soldOut}</span>
                    ) : p.sizes.length ? (
                      <div role="group" aria-label={L.size} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                        {p.sizes.map((sz) => <button key={sz} className="sz" onClick={() => s.add(p, sz)} aria-label={`${L.toCart}: ${p.name}, ${L.sizeL} ${sz}`} style={{ minWidth: 44, height: 40, padding: '0 8px', border: '1px solid var(--line3)', background: 'transparent', color: 'var(--text)', font: '500 13px var(--font)', cursor: 'pointer', transition: 'background .2s,color .2s' }}>{sz}</button>)}
                      </div>
                    ) : (
                      <button className="bt" onClick={() => s.add(p)} style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 14, height: 44, padding: '0 18px', border: `1px solid ${q ? 'var(--text)' : 'var(--line3)'}`, background: q ? 'var(--text)' : 'transparent', color: q ? 'var(--bg)' : 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>
                        {q > 0 && <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M2 7.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>}
                        {q > 0 ? `${L.inCart} · ${q}` : L.toCart}
                      </button>
                    )}
                  </article>
                )
              })}
            </div>
            {s.status === 'ready' && !items.length && <p style={{ padding: '64px 0', color: 'var(--text3)' }}>{L.none}</p>}
          </section>
        </div>
      </main>
      <Footer wide />

      {/* шторка фильтров (mobile) */}
      {sheet && (
        <>
          <div className="ov" onClick={() => setSheet(false)} style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(5,5,6,.7)' }} />
          <div role="dialog" aria-modal="true" aria-label={L.filters} onKeyDown={(e) => e.key === 'Escape' && setSheet(false)} className="bs" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 81, maxHeight: '86vh', overflowY: 'auto', background: 'var(--panel)', borderTop: '1px solid var(--line2)', borderRadius: 'var(--r-block) var(--r-block) 0 0', padding: '8px 20px 20px' }}>
            <div aria-hidden="true" style={{ width: 40, height: 4, background: 'var(--line3)', margin: '6px auto 12px' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="w" style={{ fontWeight: 600, fontSize: 20 }}>{L.filters}</span>
              <button autoFocus onClick={() => setSheet(false)} aria-label={L.close} className="icon-btn" style={{ border: 0 }}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" /></svg></button>
            </div>
            <div style={{ ...label, marginTop: 14 }}>{L.cat}</div>
            <div role="group" aria-label={L.cat} style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {CATS.map((k) => <button key={k} onClick={() => setCat(k)} aria-pressed={cat === k} style={pill(cat === k)}>{L.cats[k]} <span style={{ fontSize: 12, opacity: 0.6 }}>{forCats.filter((p) => k === 'all' || p.category === k).length}</span></button>)}
            </div>
            <div style={{ ...label, marginTop: 22 }}>{L.price}</div>
            <div role="group" aria-label={L.price} style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {BANDS.map((k) => <button key={k} onClick={() => setBand(k)} aria-pressed={band === k} style={pill(band === k)}>{L.prices[k]}</button>)}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 26 }}>
              <button onClick={clear} style={{ flex: 1, height: 52, border: '1px solid var(--line3)', background: 'transparent', color: 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>{L.clear}</button>
              <button onClick={() => setSheet(false)} style={{ flex: 1.4, height: 52, border: 0, background: 'var(--text)', color: 'var(--bg)', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>{L.showN} · {L.found(items.length)}</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
