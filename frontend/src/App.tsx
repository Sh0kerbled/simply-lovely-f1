import { LangProvider } from './i18n'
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

function Routes() {
  const path = usePath().replace(/\/+$/, '') || '/'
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

export default function App() {
  return (
    <LangProvider>
      <RouterProvider>
        <ShopProvider>
          <Routes />
          <CartDrawer />
          <CartToast />
        </ShopProvider>
      </RouterProvider>
    </LangProvider>
  )
}
