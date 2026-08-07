import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { calcLevel } from '../../utils/gamification.js'
import { NavIcon } from '../ui/EqKit.jsx'
import Icon from '../icons/Icon.jsx'
import styles from './Navbar.module.css'

export default function Navbar() {
  const { currentUser, logout } = useAuth()
  const { getUserStats } = useGamification()
  const { lang, toggleLang, t } = useLanguage()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (!currentUser) return null

  // Hide the mobile bottom nav during active study/test sessions
  const inSession = ['/study/', '/tests/', '/monthly/'].some(p => pathname.startsWith(p))

  const isStudent = currentUser.role === 'student'
  const stats = isStudent ? getUserStats(currentUser.id) : null
  const lvl   = stats ? calcLevel(stats.totalXP) : null

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const dashPath = `/${currentUser.role}`
  const navLink = (to, label, end = false) => (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `${styles.link} ${isActive ? styles.linkActive : ''}`}
    >
      {label}
    </NavLink>
  )

  return (
    <>
      <header className={`${styles.nav} ${isStudent ? styles.navLight : ''}`}>
        <div className={styles.inner}>
          <Link to={dashPath} className={styles.logo}>🎓 <span className={styles.logoAccent}>Edu</span>Quest</Link>

          <div className={styles.links}>
            {currentUser.role === 'student' && (
              <>
                {navLink('/student',     t('nav.myLearning'),  true)}
                {navLink('/learn',       t('eq.learn'))}
                {navLink('/leaderboard', t('nav.leaderboard'))}
              </>
            )}
            {currentUser.role === 'teacher' && (
              <>
                {navLink('/teacher',          t('nav.dashboard'), true)}
                {navLink('/teacher/progress', t('nav.progress'))}
              </>
            )}
            {currentUser.role === 'admin' && (
              <>
                {navLink('/admin',          t('nav.dashboard'), true)}
                {navLink('/admin/users',    t('nav.users'))}
                {navLink('/admin/subjects', t('nav.subjects'))}
                {navLink('/admin/reports',  t('nav.reports'))}
              </>
            )}
          </div>

          <div className={styles.right}>
            {currentUser.role === 'student' && stats && (
              <div className={styles.xpChip}>
                <span><Icon name="bolt" size={16} /></span>
                <span>{stats.totalXP.toLocaleString()} XP</span>
              </div>
            )}
            <Link
              to={currentUser.role === 'student' ? '/profile' : '#'}
              className={styles.avatar}
              style={{ background: currentUser.avatarColor }}
            >
              {(currentUser.name?.[0] || '?').toUpperCase()}
            </Link>
            <span className={styles.name}>{currentUser.name}</span>
            <button onClick={toggleLang} className={styles.langBtn} title="Change language">
              {lang === 'en' ? '🇷🇺 RU' : '🇬🇧 EN'}
            </button>
            <button onClick={handleLogout} className={styles.logout}>{t('nav.logout')}</button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar — icons only */}
      {!inSession && <nav className={`${styles.bottomNav} ${isStudent ? styles.navLight : ''}`}>
        {currentUser.role === 'student' && (
          <>
            {[
              { to: '/student',     end: true,  icon: 'home',    label: t('nav.home') },
              { to: '/learn',       end: false, icon: 'learn',   label: t('eq.learn') },
              { to: '/leaderboard', end: false, icon: 'trophy',  label: t('eq.league') },
              { to: '/profile',     end: false, icon: 'profile', label: t('nav.profile') },
            ].map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                aria-label={item.label}
                className={({ isActive }) => `${styles.tab} ${styles.tabEq} ${isActive ? styles.tabActive : ''}`}
              >
                {({ isActive }) => (
                  <span className={styles.iconPill}>
                    <NavIcon name={item.icon} active={isActive} />
                  </span>
                )}
              </NavLink>
            ))}
          </>
        )}
        {currentUser.role === 'teacher' && (
          <>
            <NavLink to="/teacher" end className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
              <span className={styles.tabIcon}>📊</span>
              <span className={styles.tabLabel}>{t('nav.dashboard')}</span>
            </NavLink>
            <NavLink to="/teacher/progress" className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
              <span className={styles.tabIcon}>📈</span>
              <span className={styles.tabLabel}>{t('nav.progress')}</span>
            </NavLink>
          </>
        )}
        {currentUser.role === 'admin' && (
          <>
            <NavLink to="/admin" end className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
              <span className={styles.tabIcon}>🛡️</span>
              <span className={styles.tabLabel}>{t('nav.admin')}</span>
            </NavLink>
            <NavLink to="/admin/users" className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
              <span className={styles.tabIcon}>👥</span>
              <span className={styles.tabLabel}>{t('nav.users')}</span>
            </NavLink>
          </>
        )}
      </nav>}
    </>
  )
}
