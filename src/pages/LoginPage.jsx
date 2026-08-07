import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { supabase } from '../lib/supabase.js' // used for password reset
import Icon from '../components/icons/Icon.jsx'
import styles from './LoginPage.module.css'

const COLORS = ['#ff7a7a','#4dabf7','#69db7c','#ffd43b','#cc5de8','#ff8c42','#38d9a9']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  )
}

// mode: 'signin' | 'signup' | 'forgot'

export default function LoginPage() {
  const { currentUser, login, loginWithGoogle, signup } = useAuth()
  const { lang, toggleLang, t } = useLanguage()
  const navigate = useNavigate()

  const [mode, setMode] = useState('signin')
  const [showForm, setShowForm] = useState(false) // false = hero welcome screen

  // sign-in fields
  const [siEmail, setSiEmail] = useState('')
  const [siPassword, setSiPassword] = useState('')

  // sign-up fields
  const [suName, setSuName] = useState('')
  const [suEmail, setSuEmail] = useState('')
  const [suPassword, setSuPassword] = useState('')
  const [suConfirm, setSuConfirm] = useState('')

  // forgot-password fields
  const [fpEmail, setFpEmail] = useState('')
  const [fpSent, setFpSent] = useState(false)

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [verifyEmail, setVerifyEmail] = useState(null) // non-null = show verify screen
  const [resendSent, setResendSent] = useState(false)

  useEffect(() => {
    if (currentUser) navigate(`/${currentUser.role}`, { replace: true })
  }, [currentUser, navigate])

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setFpSent(false)
    setResendSent(false)
  }

  const handleSignIn = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(siEmail.trim().toLowerCase(), siPassword)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignUp = async (e) => {
    e.preventDefault()
    setError('')
    const email = suEmail.trim().toLowerCase()
    const name = suName.trim()
    if (!name) { setError(t('login.nameRequired')); return }
    if (name.length > 100) { setError(t('login.nameTooLong')); return }
    if (!EMAIL_RE.test(email)) { setError(t('login.invalidEmail')); return }
    if (suPassword.length < 8) { setError(t('login.passwordTooShort')); return }
    if (suPassword !== suConfirm) { setError(t('login.passwordsNoMatch')); return }
    setSubmitting(true)
    try {
      const color = COLORS[Math.floor(Math.random() * COLORS.length)]
      const { needsConfirmation } = await signup(email, suPassword, name, 'student', color)
      if (needsConfirmation) {
        setVerifyEmail(email)
        setSuName('')
        setSuEmail('')
        setSuPassword('')
        setSuConfirm('')
      }
      // if needsConfirmation is false, onAuthStateChange fires and navigates automatically
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendConfirmation = async () => {
    setError('')
    setResendSent(false)
    setSubmitting(true)
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: verifyEmail,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      })
      if (error) throw error
      setResendSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        fpEmail.trim().toLowerCase(),
        { redirectTo: `${window.location.origin}/login` }
      )
      if (error) throw error
      setFpSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setError('')
    setSubmitting(true)
    try {
      await loginWithGoogle()
      // loginWithGoogle redirects the browser to Google — no further action needed here.
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  // ── Shared shell: eq theme wrapper + top-right language pills ──
  const shell = (children) => (
    <div className={`eq ${styles.page}`}>
      <div className={styles.col}>
        <div className={styles.langRow}>
          {['en', 'ru'].map(l => (
            <button key={l} type="button"
              className={`eq-chip ${styles.langPill} ${lang === l ? styles.langActive : ''}`}
              onClick={() => { if (lang !== l) toggleLang() }}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        {children}
      </div>
    </div>
  )

  // ── Email verification pending ──────────────────────────────────
  if (verifyEmail) {
    return shell(
      <div className={styles.centerWrap}>
        <div className={`eq-card eq-pop ${styles.card}`}>
          <div className={styles.cardEmoji}>📧</div>
          <h1 className={styles.cardTitle}>{t('login.checkEmail')}</h1>
          <p className={`eq-muted ${styles.cardText}`}>
            {t('login.verifySentTo')}<br /><strong>{verifyEmail}</strong>.<br /><br />
            {t('login.verifyInstructions')}
          </p>
          {error && <p className={styles.error}>{error}</p>}
          {resendSent && <p className={styles.successMsg} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="check" size={14} /> {t('login.resendSent')}</p>}
          <button className={`eq-btn ${styles.btnGap}`} disabled={submitting}
            onClick={handleResendConfirmation}>
            {submitting ? t('login.sending') : t('login.resendConfirmation')}
          </button>
          <button className={`eq-btn ghost ${styles.btnGapSm}`}
            onClick={() => { setVerifyEmail(null); setResendSent(false); setMode('signin') }}>
            {t('login.backToSignIn')}
          </button>
        </div>
      </div>
    )
  }

  // ── Forgot password sent ────────────────────────────────────────
  if (mode === 'forgot' && fpSent) {
    return shell(
      <div className={styles.centerWrap}>
        <div className={`eq-card eq-pop ${styles.card}`}>
          <div className={styles.cardEmoji}>📬</div>
          <h1 className={styles.cardTitle}>{t('login.emailSent')}</h1>
          <p className={`eq-muted ${styles.cardText}`}>
            {t('login.resetSentTo')}<br /><strong>{fpEmail}</strong>.<br /><br />
            {t('login.resetSentSub')}
          </p>
          <button className={`eq-btn ghost ${styles.btnGap}`}
            onClick={() => { setFpSent(false); setFpEmail(''); switchMode('signin') }}>
            {t('login.backToSignIn')}
          </button>
        </div>
      </div>
    )
  }

  // ── Forgot password form ────────────────────────────────────────
  if (mode === 'forgot') {
    return shell(
      <div className={styles.centerWrap}>
        <div className={`eq-card eq-pop ${styles.card}`}>
          <div className={styles.cardEmoji}>🔑</div>
          <h1 className={styles.cardTitle}>{t('login.resetPassword')}</h1>
          <p className={`eq-muted ${styles.cardText}`}>{t('login.resetSub')}</p>

          {error && <p className={styles.error}>{error}</p>}

          <form className={styles.form} onSubmit={handleForgotPassword}>
            <label className={styles.label}>{t('login.email')}</label>
            <input
              className={styles.input}
              type="email"
              value={fpEmail}
              onChange={e => setFpEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoFocus
              required
            />
            <button type="submit" className={`eq-btn ${styles.submit}`} disabled={submitting}>
              {submitting ? t('login.sending') : t('login.sendResetLink')}
            </button>
            <button type="button" className={`${styles.forgotLink} ${styles.centerLink}`}
              onClick={() => switchMode('signin')}>
              {t('login.backToSignIn')}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // ── Hero welcome screen ─────────────────────────────────────────
  if (!showForm) {
    return shell(
      <>
        <div className={styles.hero}>
          <div className={`eq-float ${styles.owl}`}><Icon name="owl" size={88} style={{ color: 'var(--primary)' }} /></div>
          <div className={`eq-eyebrow ${styles.eyebrow}`}>EDUQUEST.UZ</div>
          <h1 className={styles.tagline}>
            {t('eq.tagline').split('\n').map((line, i, arr) => (
              <span key={i}>{line}{i < arr.length - 1 && <br />}</span>
            ))}
          </h1>
          <p className={`eq-muted ${styles.taglineSub}`}>{t('eq.taglineSub')}</p>
        </div>

        <div className={styles.actions}>
          {error && <p className={styles.error}>{error}</p>}
          <button className="eq-btn" onClick={() => { setShowForm(true); switchMode('signup') }}>
            {t('eq.startLearning')}
          </button>
          <button className={`eq-btn ghost ${styles.googleBtn}`}
            onClick={handleGoogleSignIn} disabled={submitting}>
            <GoogleIcon /> {t('login.continueWithGoogle')}
          </button>
          <p className={`eq-muted ${styles.already}`}>
            {t('eq.alreadyAccount')}{' '}
            <button type="button" className={styles.loginLink}
              onClick={() => { setShowForm(true); switchMode('signin') }}>
              {t('eq.logIn')}
            </button>
          </p>
        </div>
      </>
    )
  }

  // ── Sign in / Sign up form card ─────────────────────────────────
  return shell(
    <div className={styles.centerWrap}>
      <div className={`eq-card eq-pop ${styles.card}`}>
        <button type="button" className={styles.backBtn} aria-label="Back"
          onClick={() => { setShowForm(false); setError('') }}>
          ←
        </button>
        <div className={styles.cardEmoji}><Icon name="owl" size={42} style={{ margin: '0 auto', color: 'var(--primary)' }} /></div>

        <div className={styles.tabs}>
          <button type="button"
            className={`${styles.tab} ${mode === 'signin' ? styles.tabActive : ''}`}
            onClick={() => switchMode('signin')}>
            {t('login.signIn')}
          </button>
          <button type="button"
            className={`${styles.tab} ${mode === 'signup' ? styles.tabActive : ''}`}
            onClick={() => switchMode('signup')}>
            {t('login.createAccount')}
          </button>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {mode === 'signin' && (
          <form className={styles.form} onSubmit={handleSignIn}>
            <label className={styles.label}>{t('login.email')}</label>
            <input className={styles.input} type="email" value={siEmail}
              onChange={e => setSiEmail(e.target.value)} placeholder="you@example.com"
              autoComplete="email" autoFocus required />
            <label className={styles.label}>{t('login.password')}</label>
            <input className={styles.input} type="password" value={siPassword}
              onChange={e => setSiPassword(e.target.value)} placeholder="••••••••"
              autoComplete="current-password" required />
            <button type="button" className={styles.forgotLink} onClick={() => switchMode('forgot')}>
              {t('login.forgotPassword')}
            </button>
            <button type="submit" className={`eq-btn ${styles.submit}`} disabled={submitting}>
              {submitting ? t('login.signingIn') : t('login.signIn')}
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form className={styles.form} onSubmit={handleSignUp}>
            <label className={styles.label}>{t('login.yourName')}</label>
            <input className={styles.input} value={suName}
              onChange={e => setSuName(e.target.value)} placeholder={t('login.namePlaceholder')}
              autoComplete="name" autoFocus required />
            <label className={styles.label}>{t('login.email')}</label>
            <input className={styles.input} type="email" value={suEmail}
              onChange={e => setSuEmail(e.target.value)} placeholder="you@example.com"
              autoComplete="email" required />
            <label className={styles.label}>{t('login.password')}</label>
            <input className={styles.input} type="password" value={suPassword}
              onChange={e => setSuPassword(e.target.value)} placeholder={t('login.minChars')}
              autoComplete="new-password" minLength={8} required />
            <label className={styles.label}>{t('login.confirmPassword')}</label>
            <input className={styles.input} type="password" value={suConfirm}
              onChange={e => setSuConfirm(e.target.value)} placeholder={t('login.repeatPassword')}
              autoComplete="new-password" required />
            <p className={styles.roleNote}>{t('login.roleNote')}</p>
            <button type="submit" className={`eq-btn ${styles.submit}`} disabled={submitting}>
              {submitting ? t('login.creating') : t('login.createAccount')}
            </button>
          </form>
        )}

        <div className={styles.divider}>{t('login.orWith')}</div>

        <button type="button" className={`eq-btn ghost ${styles.googleBtn}`}
          onClick={handleGoogleSignIn} disabled={submitting}>
          <GoogleIcon /> {t('login.continueWithGoogle')}
        </button>
      </div>
    </div>
  )
}
