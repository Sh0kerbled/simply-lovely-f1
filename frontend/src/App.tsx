import { useEffect, useRef } from 'react'
import Admin from './admin/Admin'
import AdminLogin from './admin/AdminLogin'
import { api } from './api'
import { LangProvider, useLang } from './i18n'
import Calendar from './pages/Calendar'
import Home from './pages/Home'
import Replay from './pages/Replay'
import Results from './pages/Results'
import Shop from './pages/Shop'
import Stub from './pages/Stub'
import Telemetry from './pages/Telemetry'
import { RouterProvider, usePath } from './router'
import { CartDrawer, CartToast } from './shop/CartDrawer'
import { ShopProvider } from './shop/ShopContext'

function Page({ path }: { path: string }) {
  switch (path) {
    case '/': return <Home />
    case '/calendar': return <Calendar />
    case '/results': return <Results />
    case '/telemetry': return <Telemetry />
    case '/shop': return <Shop />
    case '/replays': return <Replay />
    case '/login': return <Stub kind="login" />
    default: return <Stub kind="notFound" />
  }
}

/** Просмотр страницы → /api/track/. Источник (referrer) шлём только с первым просмотром за визит. */
function usePageViews(path: string) {
  const { lang } = useLang()
  const first = useRef(true)
  useEffect(() => {
    if (path.startsWith('/admin')) return
    api.track({ path, lang, ...(first.current ? { ref: document.referrer } : {}) })
    first.current = false
  }, [path]) // eslint-disable-line react-hooks/exhaustive-deps -- смена языка не новый просмотр
}

function Routes() {
  const path = usePath().replace(/\/+$/, '') || '/'
  usePageViews(path)
  if (path === '/admin/login') return <AdminLogin />
  if (path === '/admin' || path.startsWith('/admin/')) return <Admin path={path} />
  return (
    <ShopProvider>
      <Page path={path} />
      <CartDrawer />
      <CartToast />
    </ShopProvider>
  )
}

export default function App() {
  return (
    <LangProvider>
      <RouterProvider>
        <Routes />
      </RouterProvider>
    </LangProvider>
  )
}
