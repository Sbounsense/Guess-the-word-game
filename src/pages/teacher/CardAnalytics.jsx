import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import styles from './CardAnalytics.module.css'

const COLUMNS = [
  { key: 'title',    label: 'Deck' },
  { key: 'cards',    label: 'Cards' },
  { key: 'attempts', label: 'Attempts' },
  { key: 'students',   label: 'Students' },
  { key: 'accuracy', label: 'Avg Accuracy' },
]

export default function CardAnalytics() {
  const { currentUser } = useAuth()
  const { getDecks, getProgress } = useData()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState('accuracy')
  const [sortDir, setSortDir] = useState('asc')

  const decks = getDecks().filter(d => d.createdBy === currentUser.id)
  const allProgress = getProgress ? getProgress() : []

  // Build per-deck stats: for each deck, count correct/total per card index
  // Progress rows have: deckId, score (correct), total
  // We don't have per-card breakdown in progress — so show deck-level stats
  // Group by deckId: avg accuracy, total attempts, total students

  let deckStats = decks.map(deck => {
    const rows = allProgress.filter(p => p.deckId === deck.id)
    const attempts = rows.length
    const totalCorrect = rows.reduce((s, p) => s + (p.score || 0), 0)
    const totalCards = rows.reduce((s, p) => s + (p.total || 0), 0)
    const accuracy = totalCards > 0 ? Math.round((totalCorrect / totalCards) * 100) : null
    const students = new Set(rows.map(p => p.userId)).size
    return { deck, attempts, accuracy, students, cards: (deck.cards || []).length }
  })

  if (search.trim()) {
    const q = search.trim().toLowerCase()
    deckStats = deckStats.filter(d => d.deck.title.toLowerCase().includes(q))
  }

  const sortVal = (d) => {
    if (sortKey === 'title') return d.deck.title.toLowerCase()
    if (sortKey === 'accuracy') return d.accuracy === null ? -1 : d.accuracy
    return d[sortKey]
  }
  deckStats.sort((a, b) => {
    const av = sortVal(a), bv = sortVal(b)
    const cmp = av < bv ? -1 : av > bv ? 1 : 0
    return sortDir === 'asc' ? cmp : -cmp
  })

  const handleSort = (key) => {
    if (key === sortKey) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir(key === 'title' ? 'asc' : 'desc') }
  }

  return (
    <div className="page">
      <div className="flex-between" style={{ marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>📊 Deck Analytics</h1>
        <button className={styles.back} onClick={() => navigate('/teacher')}>← Back</button>
      </div>

      {decks.length === 0 ? (
        <div className="empty-state"><p>No decks yet.</p></div>
      ) : (
        <>
          <input
            className={styles.searchInput}
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search your decks…"
          />
          {deckStats.length === 0 ? (
            <div className="empty-state" style={{ marginTop: 16 }}><p>No decks match your search.</p></div>
          ) : (
            <div className={styles.table}>
              <div className={styles.thead}>
                {COLUMNS.map(col => (
                  <span key={col.key} onClick={() => handleSort(col.key)} style={{ cursor: 'pointer', userSelect: 'none' }}>
                    {col.label}{sortKey === col.key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
                  </span>
                ))}
              </div>
              {deckStats.map(({ deck, attempts, accuracy, students, cards }) => (
                <div key={deck.id} className={styles.row}>
                  <span className={styles.deckName}>{deck.title}</span>
                  <span className={styles.cell}>{cards}</span>
                  <span className={styles.cell}>{attempts}</span>
                  <span className={styles.cell}>{students}</span>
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
        </>
      )}
    </div>
  )
}
