import { useEffect, useState, type ReactNode } from 'react'
import { common, LANGS, useLang, useT } from '../i18n'
import { Link, usePath } from '../router'
import { useShop } from '../shop/ShopContext'

export type NavKey = 'cal' | 'res' | 'tel' | 'rep' | 'shop'
const NAV: [NavKey, string][] = [['cal', '/calendar'], ['res', '/results'], ['tel', '/telemetry'], ['rep', '/replays'], ['shop', '/shop']]
const navKeyOf = (path: string) => NAV.find(([, h]) => path.startsWith(h))?.[0]

export function Logo() {
  return (
    <Link href="/" className="w" style={{ display: 'flex', alignItems: 'center', gap: 12, fontWeight: 500, fontSize: 15 }}>
      <svg aria-hidden="true" width="26" height="14" viewBox="0 0 26 14"><path d="M6 0H26L20 14H0Z" fill="#E10600" /></svg>Simply Lovely
    </Link>
  )
}

function LangSwitch({ big = false }: { big?: boolean }) {
  const { lang, setLang } = useLang()
  return (
    <div className={big ? undefined : 'hm'} role="group" aria-label="Язык / Тіл / Language" style={{ display: 'flex', gap: big ? 8 : 2 }}>
      {LANGS.map((id) => {
        const on = lang === id
        return big ? (
          <button key={id} onClick={() => setLang(id)} aria-pressed={on} style={{ minWidth: 48, height: 44, border: '1px solid var(--line2)', background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: "500 13px var(--font)", cursor: 'pointer' }}>{id.toUpperCase()}</button>
        ) : (
          <button key={id} onClick={() => setLang(id)} aria-pressed={on} style={{ position: 'relative', minWidth: 36, height: 44, border: 0, background: 'transparent', color: on ? 'var(--text)' : 'var(--text3)', font: "500 12px var(--font)", cursor: 'pointer', transition: 'color .3s' }}>
            {id.toUpperCase()}
            <span aria-hidden="true" style={{ position: 'absolute', left: 8, right: 8, bottom: 8, height: 1, background: 'var(--text)', transform: `scaleX(${on ? 1 : 0})`, transition: 'transform .35s var(--ease)' }} />
          </button>
        )
      })}
    </div>
  )
}

const cartIcon = <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>

function CartButton({ boxed }: { boxed: boolean }) {
  const L = useT(common)
  const { count, openCart, bump } = useShop()
  const aria = `${L.cart}: ${count} ${L.cartIn}`
  if (!boxed) {
    return <button onClick={openCart} aria-label={aria} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 44, padding: 0, border: 0, background: 'transparent', color: 'var(--text2)', fontSize: 14, cursor: 'pointer' }}>{cartIcon}{count}</button>
  }
  return (
    <button onClick={openCart} aria-label={aria} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 16px', border: '1px solid var(--line3)', background: 'transparent', color: 'var(--text)', fontWeight: 500, fontSize: 14, cursor: 'pointer' }}>
      {cartIcon}<span className="hs">{L.cart}</span>
      <span key={bump} className={bump ? (bump % 2 ? 'b1' : 'b2') : ''} style={{ display: 'inline-block', color: 'var(--text2)' }}>{count}</span>
    </button>
  )
}

function MobileMenu({ onClose, active }: { onClose: () => void; active?: NavKey }) {
  const L = useT(common)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  return (
    <div role="dialog" aria-modal="true" aria-label={L.menu} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="mmv"
      style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'var(--bg)', display: 'flex', flexDirection: 'column', padding: '16px 20px 28px', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <span onClick={onClose}><Logo /></span>
        <button autoFocus onClick={onClose} aria-label={L.closeM} className="icon-btn"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.6" /></svg></button>
      </div>
      <nav aria-label={L.menu} style={{ marginTop: 32, borderTop: '1px solid var(--line)' }}>
        {NAV.map(([k, href], i) => {
          const cur = k === active
          return (
            <Link key={k} href={href} onClick={onClose} aria-current={cur ? 'page' : undefined} className="w mi"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 0', borderBottom: '1px solid var(--line)', fontWeight: 600, fontSize: 28, lineHeight: 1, letterSpacing: '-.03em', color: cur ? 'var(--accent)' : 'var(--text)', animationDelay: (i * 0.05 + 0.05).toFixed(2) + 's' }}>
              {L[k]}<span aria-hidden="true" style={{ fontSize: 20, color: cur ? 'var(--accent)' : 'var(--text3)' }}>→</span>
            </Link>
          )
        })}
      </nav>
      <div style={{ marginTop: 'auto', paddingTop: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <LangSwitch big />
        <Link href="/login" onClick={onClose} style={{ display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 20px', background: 'var(--text)', color: 'var(--bg)', fontWeight: 500, fontSize: 14, borderRadius: 'var(--r-ctl)' }}>{L.login}</Link>
      </div>
    </div>
  )
}

/** Навбар. variant="hero" — прозрачный поверх героя главной, иначе — полоса с линией снизу. */
export function Header({ variant = 'bar', wide = false }: { variant?: 'hero' | 'bar'; wide?: boolean }) {
  const L = useT(common)
  const active = navKeyOf(usePath())
  const [open, setOpen] = useState(false)
  const boxedCart = active === 'shop'

  const nav = (
    <nav className="wrap" style={{ maxWidth: wide ? 1440 : 1360, padding: '24px 40px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 36px' }}>
      <Logo />
      <div className="hs" style={{ display: 'flex', gap: 28, flex: 1, fontSize: 14, color: 'var(--text2)' }}>
        {NAV.map(([k, href]) => k === active
          ? <Link key={k} href={href} aria-current="page" style={{ padding: '8px 0', color: 'var(--text)', borderBottom: '1px solid var(--accent)' }}>{L[k]}</Link>
          : <Link key={k} href={href} className="u" style={{ padding: '8px 0', color: 'var(--text2)' }}>{L[k]}</Link>)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: boxedCart ? 16 : 24, marginLeft: 'auto' }}>
        <LangSwitch />
        <CartButton boxed={boxedCart} />
        <Link className="hm" href="/login" style={boxedCart
          ? { display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 18px', fontSize: 14, fontWeight: 500, color: 'var(--text2)' }
          : { display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 16px', border: '1px solid var(--line3)', borderRadius: 'var(--r-ctl)', fontSize: 14, fontWeight: 500 }}>{L.login}</Link>
      </div>
      <button className="mb icon-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={L.menu} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12"><path d="M0 1H18M0 6H18M0 11H18" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
    </nav>
  )

  return (
    <>
      {variant === 'hero' ? <header style={{ position: 'relative', zIndex: 5 }}>{nav}</header> : <header style={{ borderBottom: '1px solid var(--line)' }}>{nav}</header>}
      {open && <MobileMenu onClose={() => setOpen(false)} active={active} />}
    </>
  )
}

export function Footer({ wide = false, short = false }: { wide?: boolean; short?: boolean }) {
  const L = useT(common)
  const text = short ? L.foot.split('. ').slice(0, 2).join('. ') + '.' : L.foot
  return (
    <footer style={{ marginTop: 140, borderTop: '1px solid var(--line)', overflow: 'hidden' }}>
      <div className="wrap" style={{ maxWidth: wide ? 1440 : 1360, padding: '36px 40px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, fontSize: 13, color: 'var(--text3)' }}>
          <span style={{ maxWidth: 640 }}>{text}</span><span>© 2026 Simply Lovely F1</span>
        </div>
      </div>
    </footer>
  )
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className} style={{ minHeight: '100vh' }}>{children}</div>
}
