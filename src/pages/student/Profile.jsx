import { useAuth } from '../../context/AuthContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { calcLevel } from '../../utils/gamification.js'
import { BADGE_DEFS } from '../../data/badges.js'
import { Ring } from '../../components/ui/EqKit.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './Profile.module.css'

const BADGE_TILE_COLORS = [
  'var(--gold-soft)', 'var(--sky-soft)', 'var(--streak-soft)',
  'var(--pink-soft)', 'var(--success-soft)', 'var(--primary-soft)',
]

export default function Profile() {
  const { currentUser } = useAuth()
  const { getUserStats } = useGamification()
  const { getProgress } = useData()
  const { t } = useLanguage()
  const stats = getUserStats(currentUser.id)
  const lvl = calcLevel(stats.totalXP)

  const xpInLevel  = stats.totalXP - lvl.xp
  const xpForLevel = lvl.nextXP - lvl.xp

  const progressData = getProgress().filter(p => p.userId === currentUser.id)
  const totalCards   = progressData.reduce((s, p) => s + (p.total || 0), 0)
  const totalCorrect = progressData.reduce((s, p) => s + (p.score || 0), 0)
  const accuracy     = totalCards > 0 ? Math.round((totalCorrect / totalCards) * 100) : 0
  const lessonsDone  = new Set(progressData.map(p => p.deckId).filter(Boolean)).size

  const earnedIds = stats.badges || []
  const statTiles = [
    { emoji: 'flame',  value: stats.currentStreak || 0,              label: t('eq.dayStreak') },
    { emoji: 'star',   value: (stats.totalXP || 0).toLocaleString(), label: t('eq.totalXp') },
    { emoji: 'book',   value: lessonsDone,                           label: t('eq.lessons') },
    { emoji: 'target', value: `${accuracy}%`,                        label: t('eq.accuracy') },
  ]

  // Study calendar heatmap — last 84 days (12 weeks)
  const todayDate = new Date()
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(todayDate)
    d.setDate(todayDate.getDate() - (83 - i))
    return d.toISOString().slice(0, 10)
  })
  const cardsByDay = {}
  progressData.forEach(p => {
    cardsByDay[p.sessionDate] = (cardsByDay[p.sessionDate] || 0) + (p.total || 0)
  })
  const getHeatLevel = (count) => {
    if (!count) return 0
    if (count < 5) return 1
    if (count < 15) return 2
    if (count < 30) return 3
    return 4
  }

  return (
    <div className="eq">
      <div className="eq-pad eq-stagger">

        {/* ── Header ── */}
        <div className={styles.header}>
          <div className={styles.ringWrap}>
            <Ring pct={lvl.progress} size={104} stroke={7} color="var(--primary)">
              <div
                className={`eq-avatar ${styles.avatar}`}
                style={{ background: `linear-gradient(135deg, ${currentUser.avatarColor || '#7C5CFC'}, #9B6BFF)` }}
              >
                {(currentUser.name?.[0] || '?').toUpperCase()}
              </div>
            </Ring>
            <div className={styles.lvlPill}>LVL {lvl.level}</div>
          </div>
          <h1 className={styles.name}>{currentUser.name}</h1>
          <div className={`eq-muted ${styles.handle}`}>{lvl.label} · {currentUser.email || currentUser.name}</div>

          <div className={styles.levelBlock}>
            <div className={styles.levelLabels}>
              <span className="eq-muted">{t('eq.level', { n: lvl.level })}</span>
              <span className={styles.levelXp}>{xpInLevel} / {xpForLevel} XP</span>
            </div>
            <div className="eq-track"><div className="eq-fill" style={{ width: `${lvl.progress}%` }} /></div>
          </div>
        </div>

        {/* ── Stat tiles ── */}
        <div className={styles.statGrid}>
          {statTiles.map(s => (
            <div key={s.label} className={`eq-card ${styles.statCard}`}>
              <div className={styles.statIcon}><Icon name={s.emoji} size={26} /></div>
              <div>
                <div className={styles.statVal}>{s.value}</div>
                <div className={`eq-muted ${styles.statLabel}`}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Badges ── */}
        <div className={styles.badgeHead}>
          <h2 className={styles.sectionTitle}>{t('eq.badges')}</h2>
          <span className={`eq-muted ${styles.badgeCount}`}>{earnedIds.length}/{BADGE_DEFS.length}</span>
        </div>
        <div className={styles.badgeGrid}>
          {BADGE_DEFS.map((b, i) => {
            const earned = earnedIds.includes(b.id)
            return (
              <div key={b.id} className={`${styles.badge} ${earned ? '' : styles.badgeLocked}`} title={b.description}>
                <div
                  className={styles.badgeTile}
                  style={earned
                    ? { background: BADGE_TILE_COLORS[i % BADGE_TILE_COLORS.length], boxShadow: 'var(--shadow-sm)' }
                    : undefined}
                >
                  <Icon name={earned ? b.icon : 'lock'} size={24} />
                </div>
                <span className={styles.badgeName}>{b.name}</span>
              </div>
            )
          })}
        </div>

        {/* ── Study activity heatmap ── */}
        <div className={`eq-card ${styles.calCard}`}>
          <h2 className={styles.sectionTitle}>{t('profile.studyActivity')}</h2>
          <div className={styles.calGrid}>
            {days.map(day => (
              <div
                key={day}
                className={`${styles.calCell} ${styles[`level${getHeatLevel(cardsByDay[day])}`]}`}
                title={`${day}: ${cardsByDay[day] || 0} cards`}
              />
            ))}
          </div>
          <div className={`eq-muted ${styles.calLegend}`}>
            <span>{t('profile.less')}</span>
            {[0, 1, 2, 3, 4].map(l => <div key={l} className={`${styles.calCell} ${styles[`level${l}`]}`} />)}
            <span>{t('profile.more')}</span>
          </div>
        </div>

      </div>
    </div>
  )
}
