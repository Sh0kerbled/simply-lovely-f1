import { useEffect } from 'react'
import { common, useT } from '../i18n'
import { TEAMS } from '../data/season2026'
import { useShop } from './ShopContext'
import { iconOf, shopT } from './strings'

const X = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" /></svg>
const row = { display: 'flex', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--line)' } as const

/** Корзина-drawer справа + экран «Заказ создан». Глобальная: открывается с любой страницы. */
export function CartDrawer() {
  const s = useShop()
  const L = useT(shopT)
  const C = useT(common)

  useEffect(() => {
    if (!s.drawer) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [s.drawer])

  if (!s.drawer) return null
  const cantBuy = s.pending || !s.count

  return (
    <>
      <div className="ov" onClick={s.closeCart} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(5,5,6,.7)' }} />
      <aside role="dialog" aria-modal="true" aria-label={s.view === 'done' ? L.doneT : C.cart} className="drw"
        onKeyDown={(e) => e.key === 'Escape' && s.closeCart()}
        style={{ position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 71, width: 'min(460px,100vw)', background: 'var(--panel)', borderLeft: '1px solid var(--line2)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '22px 24px', borderBottom: '1px solid var(--line)' }}>
          <span className="w" style={{ fontWeight: 600, fontSize: 20, letterSpacing: '-.01em' }}>{s.view === 'done' ? L.doneT : C.cart}</span>
          <button autoFocus onClick={s.closeCart} aria-label={L.close} className="icon-btn" style={{ border: 0 }}>{X}</button>
        </div>

        {s.view === 'cart' ? (
          <>
            <div style={{ flex: 1, overflow: 'auto', padding: '8px 24px' }}>
              {s.lines.map((x) => {
                const t = TEAMS[x.product.team]
                return (
                  <div key={x.k} style={{ display: 'flex', gap: 16, padding: '18px 0', borderBottom: '1px solid var(--line)' }}>
                    <span style={{ flex: 'none', width: 72, height: 88, background: '#141518', borderRadius: 'var(--r-ctl)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg aria-hidden="true" viewBox="0 0 64 64" width="44" height="44"><path d={iconOf(x.sku, x.product.category)} fill="none" stroke="#8E8E8A" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.35 }}>{x.product.name}</div>
                      <div style={{ marginTop: 2, fontSize: 12, color: 'var(--text3)' }}>{t.name} · {x.size ? L.sizeL + ' ' + x.size : L.oneSize} · {s.money(Number(x.product.price))}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid var(--line2)' }}>
                          <button onClick={() => s.setQ(x.k, -1)} aria-label={L.dec + ': ' + x.product.name} style={qBtn}>−</button>
                          <span aria-live="polite" style={{ minWidth: 28, textAlign: 'center', fontSize: 14 }}>{x.q}</span>
                          <button onClick={() => s.setQ(x.k, 1)} aria-label={L.inc + ': ' + x.product.name} style={qBtn}>+</button>
                        </div>
                        <span className="w" style={{ fontWeight: 500, fontSize: 15 }}>{s.money(Number(x.product.price) * x.q)}</span>
                      </div>
                      <button className="u" onClick={() => s.setQ(x.k, -x.q)} style={{ marginTop: 8, height: 28, padding: 0, border: 0, background: 'transparent', color: 'var(--text3)', fontSize: 12, cursor: 'pointer' }}>{L.remove}</button>
                    </div>
                  </div>
                )
              })}
              {!s.lines.length && <p style={{ padding: '48px 0', color: 'var(--text3)' }}>{L.emptyCart}</p>}
            </div>
            <div style={{ padding: '20px 24px 24px', borderTop: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text2)' }}><span>{L.items}</span><span>{s.count}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 }}><span style={{ fontSize: 14 }}>{L.total}</span><span className="w" style={{ fontWeight: 600, fontSize: 26, letterSpacing: '-.02em' }}>{s.money(s.totalUsd)}</span></div>
              <p style={{ margin: '12px 0 0', fontSize: 12, color: 'var(--text3)' }}>{L.noPay}</p>
              {s.error && <p role="alert" style={{ margin: '12px 0 0', fontSize: 13, color: '#FF6B66' }}>{L.errors[s.error]}</p>}
              <button onClick={s.checkout} disabled={cantBuy} aria-busy={s.pending}
                style={{ width: '100%', height: 56, marginTop: 16, border: 0, background: cantBuy ? '#2A2B2F' : 'var(--text)', color: cantBuy ? 'var(--text3)' : 'var(--bg)', fontWeight: 600, fontSize: 15, cursor: cantBuy ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, transition: 'background .25s' }}>
                {s.pending && <span className="sp" aria-hidden="true" style={{ width: 16, height: 16, border: '2px solid #0A0A0B', borderRightColor: 'transparent', borderRadius: '50%' }} />}
                {s.pending ? L.buying : L.buy}
              </button>
            </div>
          </>
        ) : (
          <div style={{ flex: 1, overflow: 'auto', padding: '32px 24px' }}>
            <div style={{ width: 56, height: 56, border: '1.5px solid #39D98A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#39D98A" strokeWidth="2" /></svg>
            </div>
            <div className="w" style={{ marginTop: 24, fontWeight: 600, fontSize: 28, lineHeight: 1, letterSpacing: '-.02em' }}>{L.doneT}</div>
            <p style={{ margin: '12px 0 0', color: 'var(--text2)' }}>{L.doneS}</p>
            {s.order && (
              <dl style={{ margin: '28px 0 0', borderTop: '1px solid var(--line)' }}>
                <div style={row}><dt style={{ color: 'var(--text3)' }}>{L.orderNo}</dt><dd className="w" style={{ margin: 0, fontWeight: 500 }}>{s.order.number}</dd></div>
                <div style={row}><dt style={{ color: 'var(--text3)' }}>{L.status}</dt><dd style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 6, height: 6, background: '#39D98A' }} />{L.created}</dd></div>
                <div style={row}><dt style={{ color: 'var(--text3)' }}>{L.items}</dt><dd style={{ margin: 0 }}>{s.order.items_count}</dd></div>
                <div style={row}><dt style={{ color: 'var(--text3)' }}>{L.total}</dt><dd className="w" style={{ margin: 0, fontWeight: 600 }}>{s.money(Number(s.order.total))}</dd></div>
              </dl>
            )}
            {/* «Мои заказы» появятся в M4 (личный кабинет) */}
            <button className="btn" disabled style={{ width: '100%', justifyContent: 'center', height: 52, marginTop: 28, opacity: 0.5, cursor: 'not-allowed' }} title="M4">{L.myOrders} <span aria-hidden="true">→</span></button>
            <button className="u" onClick={s.closeCart} style={{ display: 'block', margin: '16px auto 0', height: 40, border: 0, background: 'transparent', color: 'var(--text2)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>{L.continue}</button>
          </div>
        )}
      </aside>
    </>
  )
}

const qBtn = { width: 36, height: 36, border: 0, background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: 16 } as const

/** Всплывашка «Добавлено: …» снизу по центру. */
export function CartToast() {
  const s = useShop()
  const L = useT(shopT)
  if (!s.toast || s.drawer) return null
  return (
    <div role="status" className="ts" style={{ position: 'fixed', left: '50%', bottom: 28, transform: 'translateX(-50%)', zIndex: 60, display: 'flex', alignItems: 'center', gap: 16, padding: '16px 16px 16px 20px', borderRadius: 'var(--r-card)', background: 'var(--text)', color: 'var(--bg)', boxShadow: '0 20px 50px -20px rgba(0,0,0,.8)', fontSize: 14, maxWidth: 'calc(100vw - 32px)' }}>
      <span><b style={{ fontWeight: 600 }}>{L.added}</b> {s.toast}</span>
      <button onClick={s.openCart} style={{ height: 36, padding: '0 14px', border: 0, background: 'var(--bg)', color: 'var(--text)', fontWeight: 500, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}>{L.openCart}</button>
    </div>
  )
}
