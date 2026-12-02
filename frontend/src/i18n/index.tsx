import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'ru' | 'kz' | 'en'
export const LANGS: Lang[] = ['ru', 'kz', 'en']
const HTML_LANG: Record<Lang, string> = { ru: 'ru', kz: 'kk', en: 'en' }
const KEY = 'slf1.lang'

/** Словарь страницы: одинаковая форма для всех трёх языков. */
export type Dict<T> = Record<Lang, T>

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'ru', setLang: () => {} })

function initial(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'ru' || v === 'kz' || v === 'en') return v
  } catch { /* приватный режим и т.п. */ }
  return 'ru'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initial)
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang]
    try { localStorage.setItem(KEY, lang) } catch { /* ignore */ }
  }, [lang])
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)

/** const t = useT(dict) → строки текущего языка. */
export function useT<T>(dict: Dict<T>): T {
  return dict[useLang().lang]
}

/** Общие строки: навигация, футер, отсчёт. */
export const common = {
  ru: { menu: 'Меню', closeM: 'Закрыть меню', cal: 'Календарь', res: 'Результаты', tel: 'Телеметрия', rep: 'Повторы', shop: 'Магазин', login: 'Войти', cart: 'Корзина', cartIn: 'товаров в корзине',
    toStart: 'До старта гонки', d: 'дней', h: 'часов', m: 'минут', s: 'секунд',
    foot: 'Учебный демо-проект. Не связан с Formula 1 и командами. Цены — ориентир по официальному магазину, оплата не принимается.' },
  kz: { menu: 'Мәзір', closeM: 'Мәзірді жабу', cal: 'Күнтізбе', res: 'Нәтижелер', tel: 'Телеметрия', rep: 'Қайталаулар', shop: 'Дүкен', login: 'Кіру', cart: 'Себет', cartIn: 'тауар себетте',
    toStart: 'Жарыс басталғанға дейін', d: 'күн', h: 'сағат', m: 'минут', s: 'секунд',
    foot: 'Оқу демо-жобасы. Formula 1 мен командаларға қатысы жоқ. Бағалар ресми дүкен бойынша бағдар, төлем қабылданбайды.' },
  en: { menu: 'Menu', closeM: 'Close menu', cal: 'Calendar', res: 'Results', tel: 'Telemetry', rep: 'Replays', shop: 'Shop', login: 'Sign in', cart: 'Cart', cartIn: 'items in cart',
    toStart: 'Until lights out', d: 'days', h: 'hours', m: 'min', s: 'sec',
    foot: 'A study demo project. Not affiliated with Formula 1 or any team. Prices follow the official store; no payments are taken.' },
}
