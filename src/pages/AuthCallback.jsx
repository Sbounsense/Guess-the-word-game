import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useLanguage } from '../context/LanguageContext.jsx'
import Icon from '../components/icons/Icon.jsx'
import styles from './AuthCallback.module.css'

const AUTH_TIMEOUT_MS = 15000

export default function AuthCallback() {
  const navigate = useNavigate()
  const handled = useRef(false)
  const [state, setState] = useState('loading') // 'loading' | 'confirmed' | 'error'
  const [userName, setUserName] = useState('')
  const [errorDetail, setErrorDetail] = useState('')
  const { t } = useLanguage()

  useEffect(() => {
    // Detect error params Supabase puts in the URL when OAuth exchange fails.
    // They may arrive in the query string OR the hash fragment (OAuth flows
    // use the hash) — check both, before any auth event fires.
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const urlError = params.get('error') || hashParams.get('error')
    const urlDesc = params.get('error_description') || hashParams.get('error_description')
    if (urlError) {
      handled.current = true
      setErrorDetail(urlDesc || urlError)
      setState('error')
      return
    }

    const timeoutId = setTimeout(() => {
      if (!handled.current) setState('error')
    }, AUTH_TIMEOUT_MS)

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (handled.current) return

      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
        handled.current = true
        clearTimeout(timeoutId)
        subscription.unsubscribe()
        const meta = session.user.user_metadata || {}
        const name = meta.name || meta.full_name || ''
        setUserName(name)
        setState('confirmed')
        // Fetch profile to get the user's role, then navigate to the right dashboard.
        // Default to 'student' if profile not yet available (e.g. DB trigger latency).
        const userId = session.user.id
        ;(async () => {
          let role = 'student'
          try {
            const { data } = await supabase.from('profiles').select('role').eq('id', userId).single()
            if (data?.role) role = data.role
          } catch {}
          setTimeout(() => navigate(`/${role}`, { replace: true }), 2500)
        })()
        return
      }

      // Do NOT error on INITIAL_SESSION with no session — for OAuth (Google) flows
      // Supabase fires INITIAL_SESSION before it finishes exchanging the auth code.
      // The SIGNED_IN event follows once the exchange completes. Let the timeout handle failures.
    })

    return () => {
      clearTimeout(timeoutId)
      subscription.unsubscribe()
    }
  }, [navigate])

  if (state === 'confirmed') {
    return (
      <div className={`eq ${styles.page}`}>
        <div className={`eq-card eq-rise ${styles.card}`}>
          <div className={`eq-pop ${styles.emoji}`}>🎉</div>
          <h1 className={styles.title}>{t('auth.emailConfirmed')}</h1>
          {userName && (
            <p className={styles.welcome}>
              {t('auth.welcomeName').replace('{name}', userName)}
            </p>
          )}
          <p className={`eq-muted ${styles.sub}`}>{t('auth.emailConfirmedSub')}</p>
          <div className={`eq-track ${styles.countTrack}`}>
            <div className={`eq-fill ${styles.countFill}`} />
          </div>
          <p className={`eq-muted ${styles.redirecting}`}>{t('auth.redirecting')}</p>
        </div>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className={`eq ${styles.page}`}>
        <div className={`eq-card eq-rise ${styles.card} ${styles.cardError}`}>
          <div className={styles.emoji}>⚠️</div>
          <h1 className={`${styles.title} ${styles.titleError}`}>{t('auth.signInFailed')}</h1>
          <p className={`eq-muted ${styles.sub}`}>
            {errorDetail || t('auth.signInFailedDetail')}
          </p>
          <a href="/login" className={`eq-btn ghost ${styles.backBtn}`}>
            {t('auth.backToLogin')}
          </a>
        </div>
      </div>
    )
  }

  // loading
  return (
    <div className={`eq ${styles.page}`}>
      <div className={`eq-float ${styles.owl}`}><Icon name="owl" size={60} style={{ color: 'var(--primary)' }} /></div>
      <p className={`eq-muted ${styles.loadingText}`}>{t('auth.signingIn')}</p>
    </div>
  )
}
