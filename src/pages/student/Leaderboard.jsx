import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { EqAvatar } from '../../components/ui/EqKit.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './Leaderboard.module.css'

function getLeague(rank) {
  if (rank <= 3)  return { labelKey: 'leaderboard.goldLeague',   color: '#ffb95f' }
  if (rank <= 10) return { labelKey: 'leaderboard.silverLeague', color: '#adc6ff' }
  return            { labelKey: 'leaderboard.bronzeLeague',  color: '#d97706' }
}

function getSeasonCountdown() {
  const now = new Date()
  const end = new Date(now)
  end.setDate(now.getDate() + (7 - now.getDay()) % 7 || 7)
  end.setHours(23, 59, 59, 0)
  const diff = end - now
  const d = Math.floor(diff / 86400000)
  const h = Math.floor((diff % 86400000) / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  return { d, h, m }
}

const POD_HEIGHTS = [78, 104, 62]
const POD_MEDALS  = ['medal', 'medal', 'medal']
const POD_COLORS  = ['#C0C7D6', '#FFB020', '#E59866']
const POD_RANKS   = [2, 1, 3]

export default function Leaderboard() {
  const { currentUser } = useAuth()
  const { getUsers } = useData()
  const { getAllStats } = useGamification()
  const { t } = useLanguage()

  const students = getUsers().filter(u => u.role === 'student' && u.active !== false)
  const gamificationMap = getAllStats()

  const ranked = students
    .map(u => {
      const g = gamificationMap[u.id] || { totalXP: 0, weeklyPoints: 0, currentStreak: 0 }
      return { ...u, totalXP: g.totalXP, weeklyPoints: g.weeklyPoints, streak: g.currentStreak }
    })
    .sort((a, b) => b.totalXP - a.totalXP)

  const { d } = getSeasonCountdown()

  if (ranked.length === 0) {
    return (
      <div className="eq">
        <div className="eq-pad">
          <div className={styles.empty}><p className="eq-muted">{t('leaderboard.empty')}</p></div>
        </div>
      </div>
    )
  }

  const top3 = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  // podium visual order: 2nd, 1st, 3rd
  const podium = [top3[1], top3[0], top3[2]]
  const myRank = ranked.findIndex(u => u.id === currentUser.id) + 1
  const league = getLeague(myRank > 0 ? myRank : ranked.length)

  return (
    <div className="eq">
      <div className="eq-pad eq-stagger">

        {/* header */}
        <div className={styles.header}>
          <div className={styles.crown}><Icon name="crown" size={32} /></div>
          <h1 className={styles.title}>{t(league.labelKey)}</h1>
          <p className={`eq-muted ${styles.sub}`}>{t('eq.topMoveUp')} · {t('eq.endsIn', { n: d })}</p>
        </div>

        {/* podium */}
        <div className={styles.podium}>
          {podium.map((p, idx) => p && (
            <div key={p.id} className={styles.podiumCol}>
              <div className={styles.medal}><Icon name={POD_MEDALS[idx]} size={26} style={{ color: POD_COLORS[idx] }} /></div>
              <div className={styles.avatarWrap}>
                <EqAvatar name={p.name} color={p.avatarColor} size={idx === 1 ? 58 : 48} />
                {idx === 1 && <div className={`eq-float ${styles.winnerCrown}`}><Icon name="crown" size={20} style={{ color: '#FFB020' }} /></div>}
              </div>
              <div className={styles.podiumName}>{p.name?.split(' ')[0]}</div>
              <div className={styles.podiumXp}>{p.totalXP.toLocaleString()}</div>
              <div
                className={styles.pedestal}
                style={{
                  height: POD_HEIGHTS[idx],
                  background: `linear-gradient(180deg, ${POD_COLORS[idx]}, ${POD_COLORS[idx]}cc)`,
                }}
              >
                {POD_RANKS[idx]}
              </div>
            </div>
          ))}
        </div>

        {/* list: rank 4+ */}
        {rest.length > 0 && (
          <div className={`eq-card ${styles.list}`}>
            {rest.map((u, k) => {
              const isMe = u.id === currentUser.id
              return (
                <div key={u.id} className={`${styles.row} ${isMe ? styles.rowMe : ''}`}>
                  <span className={styles.rank}>{k + 4}</span>
                  <EqAvatar name={u.name} color={u.avatarColor} size={38} />
                  <span className={`${styles.rowName} ${isMe ? styles.rowNameMe : ''}`}>
                    {u.name}{isMe ? ` (${t('leaderboard.you')})` : ''}
                  </span>
                  <span className={`${styles.trend} ${u.weeklyPoints > 0 ? styles.trendUp : ''}`}>
                    {u.weeklyPoints > 0 ? '▲' : '–'}
                  </span>
                  <span className={styles.rowXp}>{u.totalXP.toLocaleString()}</span>
                </div>
              )
            })}
          </div>
        )}

        {/* encouragement */}
        {myRank > 0 && (
          <div className={styles.footer}>
            <span className={`eq-chip ${styles.keepChip}`}>{t('eq.keepItUp', { rank: myRank })}</span>
          </div>
        )}

      </div>
    </div>
  )
}
