/* Вход в админку по макету AdminLoginU: пароль → код 2FA (или резервный) → админка.
   Только русский: админка внутренняя. Блокировку и счётчик попыток решает сервер, здесь только показываем. */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { admin, ApiError } from '../api'
import { Logo } from '../components/Layout'
import { useNow } from '../hooks'
import { Link, navigate } from '../router'
import { Ico, Spin } from './ui'

type Step = 'login' | 'otp' | 'forgot' | 'sent' | 'denied'

// та же демо-трасса, что в «Повторах», сглаженная Чайкиным
const TRACK = (() => {
  let pts = [[150, 430], [130, 250], [170, 140], [280, 100], [430, 130], [520, 90], [650, 70], [770, 110], [780, 200], [660, 240], [600, 300], [680, 350], [800, 330], [850, 420], [790, 490], [640, 500], [470, 470], [320, 510], [200, 500]]
  for (let k = 0; k < 3; k++) pts = pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] })
  return 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z'
})()

const emailErr = (e: string) => (!e.trim() ? 'Введите email' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()) ? '' : 'Проверьте адрес — например, name@mail.kz')
const attempts = (left: number) => (left === 1 ? 'Осталась 1 попытка, потом вход закроется на 15 минут.' : 'Осталось попыток: ' + left + '.')

export default function AdminLogin() {
  const [step, setStep] = useState<Step>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [shown, setShown] = useState(false)
  const [remember, setRemember] = useState(true)
  const [caps, setCaps] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [shake, setShake] = useState(0)
  const [lockUntil, setLockUntil] = useState(0)
  const [code, setCode] = useState('')
  const [backup, setBackup] = useState(false)
  const [trust, setTrust] = useState(false)
  const [paused, setPaused] = useState(false)
  const svg = useRef<SVGSVGElement>(null)
  const now = useNow(lockUntil ? 1000 : 60_000)

  useEffect(() => { document.title = 'Вход в админку · Simply Lovely F1' }, [])
  // уже вошёл — сразу в админку
  useEffect(() => { admin.me().then((m) => m.staff && navigate('/admin')).catch(() => {}) }, [])
  useEffect(() => { try { if (paused) svg.current?.pauseAnimations(); else svg.current?.unpauseAnimations() } catch { /* */ } }, [paused])

  const locked = lockUntil > now
  const left = Math.max(0, Math.ceil((lockUntil - now) / 1000))
  const fail = (t: string) => { setErr(t); setShake((n) => n + 1) }

  const handle = (e: unknown, otp = false) => {
    if (!(e instanceof ApiError)) return fail('Что-то пошло не так. Попробуйте ещё раз.')
    const d = e.details as { retry_after?: number; attempts_left?: number } | null
    if (e.code === 'network') return fail('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.')
    if (e.code === 'locked') { setErr(''); setLockUntil(Date.now() + (d?.retry_after ?? 900) * 1000); if (otp) setStep('login'); return }
    if (e.code === 'no_access') return setStep('denied')
    if (e.code === '2fa_not_set') return fail('Для входа нужна 2FA. Попросите администратора выполнить setup_2fa для вашего аккаунта.')
    if (e.code === 'expired') { setStep('login'); return fail('Время на ввод кода вышло. Войдите ещё раз.') }
    if (e.code === 'bad_code') { setCode(''); return fail((backup ? 'Код не подошёл или уже использован. Каждый резервный код работает один раз. ' : 'Код не подошёл. Он меняется каждые 30 секунд — введите текущий. ') + attempts(d?.attempts_left ?? 0)) }
    if (e.code === 'invalid') return fail('Неверный email или пароль. ' + attempts(d?.attempts_left ?? 0))
    fail('Что-то пошло не так. Попробуйте ещё раз.')
  }

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || locked) return
    setTried(true)
    if (emailErr(email) || !pass) return
    setBusy(true); setErr('')
    try {
      const r = await admin.login(email.trim(), pass, remember)
      setPass('')
      if (r.step === 'done') navigate('/admin')
      else { setStep('otp'); setCode(''); setBackup(false); setTried(false) }
    } catch (x) { setPass(''); setTried(false); handle(x) } finally { setBusy(false) }
  }

  const otpOk = backup ? code.replace('-', '').length === 8 : code.length === 6
  const submitOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!otpOk) return fail(backup ? 'В резервном коде 8 символов' : 'В коде 6 цифр')
    setBusy(true); setErr('')
    try { await admin.otp(code, backup, trust); navigate('/admin') } catch (x) { handle(x, true) } finally { setBusy(false) }
  }

  const submitForgot = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (emailErr(email) || busy) return
    setBusy(true)
    try { await admin.resetPassword(email.trim()); setStep('sent'); setTried(false) } catch (x) { handle(x) } finally { setBusy(false) }
  }

  const back = () => { setStep('login'); setErr(''); setTried(false); setCode(''); setPass('') }
  const onCaps = (e: KeyboardEvent) => setCaps(e.getModifierState('CapsLock'))
  const ee = tried ? emailErr(email) : '', pe = tried && !pass
  const btnOn = !locked && !busy

  const errBox = err && !locked && <div key={shake} role="alert" className="al-err shake">{err}</div>
  const backBtn = (t: string) => <button type="button" onClick={back} className="lk al-back"><Ico d="M19 12H5M12 19l-7-7 7-7" />{t}</button>
  const emailField = (id: string) => (
    <div>
      <label htmlFor={id} className="al-lab">Email</label>
      <input id={id} className={'fld' + (ee ? ' bad' : '')} type="email" autoFocus autoComplete="username" spellCheck={false} autoCapitalize="none"
        value={email} onChange={(e) => setEmail(e.target.value)} disabled={locked || busy} aria-invalid={!!ee} aria-describedby={id + '-e'} />
      {ee && <p id={id + '-e'} className="al-fe">{ee}</p>}
    </div>
  )

  return (
    <div className="al">
      <svg ref={svg} className="al-trk" aria-hidden="true" viewBox="100 40 780 500" preserveAspectRatio="xMidYMid meet">
        <path className="tk" d={TRACK} pathLength={1} fill="none" stroke="#17181B" strokeWidth="14" strokeLinejoin="round" />
        <path d={TRACK} fill="none" stroke="#0A0A0B" strokeWidth="10" strokeLinejoin="round" opacity=".55" />
        <g className="car"><circle r="4" fill="#F2F2F0"><animateMotion dur="56s" repeatCount="indefinite" path={TRACK} /></circle></g>
      </svg>

      <header className="al-head">
        <Logo />
        <Link href="/" className="lk al-back"><Ico d="M19 12H5M12 19l-7-7 7-7" />На сайт</Link>
      </header>

      <main className="al-main">
        <div className="al-card in">
          {step === 'login' && <>
            <div className="al-kick">Админка</div>
            <h1 className="w al-ttl" style={{ marginTop: 4 }}>Вход</h1>
            <p className="al-lead">Только для сотрудников магазина и редакторов данных.</p>
            {locked && (
              <div role="alert" className="al-lock">
                <div style={{ fontWeight: 500, color: '#F2B8BA' }}>Слишком много попыток</div>
                <p>Вход с этого адреса снова откроется через <b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>. Если забыли пароль, восстановите его — это не сбросит блокировку.</p>
              </div>
            )}
            {errBox}
            <form onSubmit={submitLogin} noValidate className="al-form">
              {emailField('lg-email')}
              <div>
                <div className="al-row"><label htmlFor="lg-pass" className="al-lab" style={{ margin: 0 }}>Пароль</label>
                  <button type="button" onClick={() => { setStep('forgot'); setErr(''); setTried(false) }} className="lk al-link">Забыли пароль?</button></div>
                <div style={{ position: 'relative' }}>
                  <input id="lg-pass" className={'fld' + (pe ? ' bad' : '')} type={shown ? 'text' : 'password'} autoComplete="current-password" value={pass}
                    onChange={(e) => setPass(e.target.value)} onKeyUp={onCaps} onKeyDown={onCaps} disabled={locked || busy}
                    aria-invalid={pe} aria-describedby="lg-pass-e lg-caps" style={{ paddingRight: 48 }} />
                  <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label="Показать пароль" className="al-eye">
                    <Ico size={18} d={shown ? 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.6 6.6C4 8.4 2.5 12 2.5 12S6 19 12 19a9.4 9.4 0 0 0 5.4-1.6' : 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'} />
                  </button>
                </div>
                {pe && <p id="lg-pass-e" className="al-fe">Введите пароль</p>}
                <p id="lg-caps" aria-live="polite" className="al-caps" style={{ margin: caps ? '8px 0 0' : 0 }}>{caps ? 'Включён Caps Lock' : ''}</p>
              </div>
              <label className="al-check"><input type="checkbox" className="cb" checked={remember} onChange={() => setRemember(!remember)} disabled={locked || busy} />Запомнить меня на 2 недели</label>
              <button type="submit" disabled={!btnOn} className="al-btn">{busy && <Spin />}{busy ? 'Проверяем…' : 'Войти'}</button>
            </form>
          </>}

          {step === 'otp' && <>
            {backBtn('Другой аккаунт')}
            <h1 className="w al-ttl" style={{ marginTop: 16 }}>Подтвердите вход</h1>
            <p className="al-lead">{backup ? 'Введите один из резервных кодов, которые вы сохранили при настройке, для' : 'Откройте приложение-аутентификатор и введите код для'} <span style={{ color: 'var(--text)' }}>{email.trim()}</span></p>
            {errBox}
            <form onSubmit={submitOtp} noValidate className="al-form">
              <div>
                <label htmlFor="lg-otp" className="al-lab">{backup ? 'Резервный код' : 'Код из приложения'}</label>
                <input id="lg-otp" key={String(backup)} className="fld w al-otp" autoFocus inputMode={backup ? 'text' : 'numeric'} autoComplete="one-time-code" spellCheck={false}
                  autoCapitalize="characters" maxLength={backup ? 9 : 6} placeholder={backup ? 'XXXX-XXXX' : '000000'} value={code} aria-describedby="lg-otp-h"
                  // оставляем только то, что бывает в коде: вставленное «123 456» тоже сработает
                  onChange={(e) => { setCode(backup ? e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 9) : e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }} />
                <p id="lg-otp-h" className="al-hint">{backup ? 'Каждый резервный код работает один раз' : 'Google Authenticator, 1Password и другие. Можно вставить из буфера'}</p>
              </div>
              <label className="al-check"><input type="checkbox" className="cb" checked={trust} onChange={() => setTrust(!trust)} />Не спрашивать код на этом устройстве 30 дней</label>
              <button type="submit" disabled={!otpOk || busy} className="al-btn">{busy && <Spin />}{busy ? 'Проверяем…' : 'Подтвердить'}</button>
              <button type="button" onClick={() => { setBackup(!backup); setCode(''); setErr('') }} className="lk al-link" style={{ padding: '4px 0' }}>
                {backup ? 'Ввести код из приложения' : 'Нет телефона? Ввести резервный код'}</button>
            </form>
          </>}

          {step === 'forgot' && <>
            {backBtn('Ко входу')}
            <h1 className="w al-ttl" style={{ marginTop: 16 }}>Новый пароль</h1>
            <p className="al-lead">Пришлём ссылку на почту. По ней можно будет задать новый пароль.</p>
            {errBox}
            <form onSubmit={submitForgot} noValidate className="al-form">
              {emailField('fg-email')}
              <button type="submit" disabled={busy} className="al-btn">{busy && <Spin />}Отправить ссылку</button>
            </form>
          </>}

          {step === 'sent' && <>
            <div role="status">
              <span aria-hidden="true" className="al-badge"><Ico size={20} d="M3 6h18v12H3zM3 7l9 6 9-6" /></span>
              <h1 className="w al-ttl" style={{ marginTop: 20 }}>Проверьте почту</h1>
              <p className="al-lead">Если адрес <span style={{ color: 'var(--text)' }}>{email.trim()}</span> есть в системе, на него пришла ссылка для нового пароля. Она действует 3 дня.</p>
              <p className="al-hint" style={{ marginTop: 12, fontSize: 13 }}>Письма нет — проверьте «Спам» или попросите другого администратора.</p>
            </div>
            <button type="button" onClick={back} autoFocus className="al-btn ghost" style={{ width: '100%', marginTop: 24 }}>Вернуться ко входу</button>
          </>}

          {step === 'denied' && <>
            <div role="alert">
              <span aria-hidden="true" className="al-badge"><Ico size={20} d="M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7a4 4 0 0 1 8 0v4" /></span>
              <h1 className="w al-ttl" style={{ marginTop: 20 }}>Нет доступа к админке</h1>
              <p className="al-lead">Аккаунт <span style={{ color: 'var(--text)' }}>{email.trim()}</span> — покупательский. Доступ выдаёт администратор в разделе «Пользователи».</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24 }}>
              <Link href="/" className="al-btn">Перейти на сайт</Link>
              <button type="button" onClick={back} autoFocus className="al-btn ghost">Войти другим аккаунтом</button>
            </div>
          </>}
        </div>
      </main>

      <footer className="al-foot">
        <span>Демо-проект, не связан с Formula 1</span>
        <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused} className="al-play">{paused ? 'Запустить анимацию' : 'Остановить анимацию'}</button>
      </footer>
    </div>
  )
}
