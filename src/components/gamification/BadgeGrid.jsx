import { BADGE_DEFS } from '../../data/badges.js'
import Icon from '../icons/Icon.jsx'
import styles from './BadgeGrid.module.css'

export default function BadgeGrid({ earnedIds = [] }) {
  return (
    <div className={styles.grid}>
      {BADGE_DEFS.map(b => {
        const earned = earnedIds.includes(b.id)
        return (
          <div key={b.id} className={`${styles.badge} ${earned ? styles.earned : styles.locked}`} title={b.description}>
            <span className={styles.icon}><Icon name={b.icon} size={28} /></span>
            <span className={styles.name}>{b.name}</span>
            {!earned && <span className={styles.lock}><Icon name="lock" size={16} /></span>}
          </div>
        )
      })}
    </div>
  )
}
