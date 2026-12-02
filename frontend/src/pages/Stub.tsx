import { Footer, Header } from '../components/Layout'
import { useT, type Dict } from '../i18n'
import { Link } from '../router'

type Kind = 'login' | 'notFound'
const T: Dict<Record<Kind, [string, string, string]> & { home: string }> = {
  ru: { login: ['Вход', 'Раздел в работе', 'Регистрация, вход и «Мои заказы» — этап M4. Сейчас заказ сохраняется за этим браузером.'],
    notFound: ['404', 'Страница не найдена', 'Такой страницы нет. Вернитесь на главную.'], home: 'На главную' },
  kz: { login: ['Кіру', 'Бөлім әзірленуде', 'Тіркелу, кіру және «Менің тапсырыстарым» — M4 кезеңі. Қазір тапсырыс осы браузерге сақталады.'],
    notFound: ['404', 'Бет табылмады', 'Мұндай бет жоқ. Басты бетке оралыңыз.'], home: 'Басты бетке' },
  en: { login: ['Sign in', 'Work in progress', 'Sign-up, sign-in and “My orders” are milestone M4. For now your order is tied to this browser.'],
    notFound: ['404', 'Page not found', 'There is no such page. Head back home.'], home: 'Home' },
}

export default function Stub({ kind }: { kind: Kind }) {
  const L = useT(T)
  const [k, title, text] = L[kind]
  return (
    <div>
      <Header />
      <main className="wrap" style={{ padding: '88px 40px 0', minHeight: '50vh' }}>
        <div className="r1 kicker">{k}</div>
        <h1 className="w r2 h2" style={{ marginTop: 22, fontSize: 64 }}>{title}</h1>
        <p className="r3" style={{ margin: '24px 0 0', maxWidth: 520, color: 'var(--text2)' }}>{text}</p>
        <Link href="/" className="btn r3" style={{ marginTop: 36 }}>{L.home} <span aria-hidden="true">→</span></Link>
      </main>
      <Footer />
    </div>
  )
}
