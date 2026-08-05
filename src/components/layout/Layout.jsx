import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import Sidebar from './Sidebar.jsx'
import styles from './Layout.module.css'

export default function Layout({ children }) {
  const { currentUser } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!currentUser) return <>{children}</>

  return (
    <div className="app-shell">
      <div className={styles.mobileBar}>
        <button className={styles.hamburger} onClick={() => setMobileOpen(true)} aria-label="Open menu">
          ☰
        </button>
        <span className={styles.mobileLogo}>EduQuest</span>
        <div style={{ width: 40 }} />
      </div>

      {mobileOpen && (
        <div className={styles.overlay} onClick={() => setMobileOpen(false)} />
      )}

      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <main className={`app-main ${currentUser.role === 'student' ? 'eq' : ''}`}>
        {children}
      </main>

      {currentUser.role === 'student' && <MobileTabBar />}
    </div>
  )
}

function MobileTabBar() {
  const TABS = [
    { to: '/student', icon: '⊞', label: 'Home' },
    { to: '/leaderboard', icon: '🏆', label: 'Ranks' },
    { to: '/profile', icon: '◎', label: 'Profile' },
  ]
  return (
    <nav className="eq-tabbar">
      {TABS.map(t => (
        <NavLink
          key={t.to}
          to={t.to}
          end
          className={({ isActive }) => `eq-tab ${isActive ? 'eq-tab-active' : ''}`}
        >
          <span className="eq-tab-icon">{t.icon}</span>
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
