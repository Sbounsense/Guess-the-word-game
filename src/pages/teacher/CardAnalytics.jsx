import { useData } from '../../context/DataContext.jsx'
import { useNavigate } from 'react-router-dom'
import styles from './CardAnalytics.module.css'

export default function CardAnalytics() {
  const { getDecks, getProgress } = useData()
  const navigate = useNavigate()

  const decks = getDecks()
  const allProgress = getProgress ? getProgress() : []

  // Build per-deck stats: for each deck, count correct/total per card index
  // Progress rows have: deckId, score (correct), total
  // We don't have per-card breakdown in progress — so show deck-level stats
  // Group by deckId: avg accuracy, total attempts, total students

  const deckStats = decks.map(deck => {
    const rows = allProgress.filter(p => p.deckId === deck.id)
    const attempts = rows.length
    const totalCorrect = rows.reduce((s, p) => s + (p.score || 0), 0)
    const totalCards = rows.reduce((s, p) => s + (p.total || 0), 0)
    const accuracy = totalCards > 0 ? Math.round((totalCorrect / totalCards) * 100) : null
    const uniqueStudents = new Set(rows.map(p => p.userId)).size
    return { deck, attempts, accuracy, uniqueStudents, totalCards }
  }).sort((a, b) => {
    // Sort: decks with data first, lowest accuracy first (most struggling)
    if (a.accuracy === null && b.accuracy === null) return 0
    if (a.accuracy === null) return 1
    if (b.accuracy === null) return -1
    return a.accuracy - b.accuracy
  })

  return (
    <div className="page">
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>📊 Deck Analytics</h1>
        <button className={styles.back} onClick={() => navigate('/teacher')}>← Back</button>
      </div>

      {deckStats.length === 0 ? (
        <div className="empty-state"><p>No decks yet.</p></div>
      ) : (
        <div className={styles.table}>
          <div className={styles.thead}>
            <span>Deck</span>
            <span>Cards</span>
            <span>Attempts</span>
            <span>Students</span>
            <span>Avg Accuracy</span>
          </div>
          {deckStats.map(({ deck, attempts, accuracy, uniqueStudents, totalCards }) => (
            <div key={deck.id} className={styles.row}>
              <span className={styles.deckName}>{deck.title}</span>
              <span className={styles.cell}>{(deck.cards || []).length}</span>
              <span className={styles.cell}>{attempts}</span>
              <span className={styles.cell}>{uniqueStudents}</span>
              <span className={styles.cell}>
                {accuracy === null ? (
                  <span className={styles.noData}>No data</span>
                ) : (
                  <div className={styles.accWrap}>
                    <div className={styles.accBar}>
                      <div
                        className={styles.accFill}
                        style={{
                          width: `${accuracy}%`,
                          background: accuracy >= 80 ? 'var(--success-dim)' : accuracy >= 50 ? 'var(--secondary-dim)' : 'var(--error-container)'
                        }}
                      />
                    </div>
                    <span className={styles.accNum} style={{
                      color: accuracy >= 80 ? 'var(--success)' : accuracy >= 50 ? 'var(--secondary)' : 'var(--error)'
                    }}>{accuracy}%</span>
                  </div>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
