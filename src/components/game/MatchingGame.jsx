import { useState, useEffect } from 'react'
import Icon from '../icons/Icon.jsx'
import styles from './MatchingGame.module.css'

export default function MatchingGame({ cards, onComplete }) {
  // Take up to 6 cards for the matching set
  const set = cards.slice(0, 6)

  const [terms, setTerms] = useState(() => shuffle([...set].map((c, i) => ({ id: i, text: c.term, cardIdx: i }))))
  const [defs, setDefs] = useState(() => shuffle([...set].map((c, i) => ({ id: i, text: c.definition, cardIdx: i }))))
  const [selectedTerm, setSelectedTerm] = useState(null)
  const [selectedDef, setSelectedDef] = useState(null)
  const [matched, setMatched] = useState(new Set()) // set of cardIdx
  const [wrong, setWrong] = useState(null) // { term, def } briefly shown red

  function shuffle(arr) {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  useEffect(() => {
    if (matched.size === set.length) {
      setTimeout(() => onComplete(matched.size, set.length), 600)
    }
  }, [matched])

  const handleTerm = (item) => {
    if (matched.has(item.cardIdx)) return
    setSelectedTerm(item)
    if (selectedDef) checkMatch(item, selectedDef)
  }

  const handleDef = (item) => {
    if (matched.has(item.cardIdx)) return
    setSelectedDef(item)
    if (selectedTerm) checkMatch(selectedTerm, item)
  }

  const checkMatch = (term, def) => {
    if (term.cardIdx === def.cardIdx) {
      setMatched(m => new Set([...m, term.cardIdx]))
      setSelectedTerm(null)
      setSelectedDef(null)
    } else {
      setWrong({ term: term.id, def: def.id })
      setTimeout(() => {
        setWrong(null)
        setSelectedTerm(null)
        setSelectedDef(null)
      }, 600)
    }
  }

  const getTermState = (item) => {
    if (matched.has(item.cardIdx)) return 'matched'
    if (wrong?.term === item.id) return 'wrong'
    if (selectedTerm?.id === item.id) return 'selected'
    return 'idle'
  }

  const getDefState = (item) => {
    if (matched.has(item.cardIdx)) return 'matched'
    if (wrong?.def === item.id) return 'wrong'
    if (selectedDef?.id === item.id) return 'selected'
    return 'idle'
  }

  const renderTile = (item, state, onClick) => (
    <button
      key={item.id}
      type="button"
      className={`eq-tap ${styles.tile} ${styles[state] || ''}`}
      onClick={onClick}
      disabled={matched.has(item.cardIdx)}
    >
      {matched.has(item.cardIdx) && <span className={styles.tick}><Icon name="check" size={14} /></span>}
      {item.text}
    </button>
  )

  return (
    <div className={styles.wrap}>
      <div className={styles.progress}>
        <span className={`display ${styles.progressNum}`}>{matched.size} / {set.length}</span> matched
      </div>
      <div className={`eq-track ${styles.track}`}>
        <div className="eq-fill" style={{ width: `${set.length ? (matched.size / set.length) * 100 : 0}%` }} />
      </div>
      <div className={styles.grid}>
        <div className={styles.col}>
          {terms.map(item => renderTile(item, getTermState(item), () => handleTerm(item)))}
        </div>
        <div className={styles.col}>
          {defs.map(item => renderTile(item, getDefState(item), () => handleDef(item)))}
        </div>
      </div>
    </div>
  )
}
