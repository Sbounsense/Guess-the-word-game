import { useState } from 'react'
import Icon from '../icons/Icon.jsx'
import styles from './FlashcardFlip.module.css'

const speak = (text, lang = 'en') => {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = lang
  utt.rate = 0.9
  window.speechSynthesis.speak(utt)
}

export default function FlashcardFlip({ card, onResult, language = 'en' }) {
  const [flipped, setFlipped] = useState(false)

  const handleKnow = () => { setFlipped(false); onResult(true) }
  const handleLearn = () => { setFlipped(false); onResult(false) }

  return (
    <div className={styles.wrap}>
      <div className={styles.scene} onClick={() => setFlipped(f => !f)}>
        <div className={`${styles.card} ${flipped ? styles.flipped : ''}`}>
          <div className={`eq-card ${styles.face} ${styles.front}`}>
            <span className={`eq-eyebrow ${styles.labelFront}`}>Term</span>
            <p className={`display ${styles.term}`}>{card.term}</p>
            <span className={styles.cornerTag}>tap to flip</span>
          </div>
          <div className={`eq-card ${styles.face} ${styles.back}`}>
            <span className={`eq-eyebrow ${styles.labelBack}`}>Definition</span>
            <p className={styles.def}>{card.definition}</p>
            <span className={styles.cornerTag}>tap to flip back</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="eq-chip"
        onClick={() => speak(flipped ? card.definition : card.term, language)}
        title="Read aloud"
      ><Icon name="speaker" size={16} style={{ display: 'inline-block', verticalAlign: '-3px', marginRight: 6 }} /> Read aloud</button>

      {flipped && (
        <div className={`eq-rise ${styles.actions}`}>
          <button type="button" className="eq-btn ghost" onClick={handleLearn}>Still learning</button>
          <button type="button" className="eq-btn success" onClick={handleKnow}>Got it! <Icon name="check" size={16} style={{ display: 'inline-block', verticalAlign: '-3px' }} /></button>
        </div>
      )}
    </div>
  )
}
