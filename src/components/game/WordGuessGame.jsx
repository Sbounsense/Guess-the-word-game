import { useState } from 'react'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Icon from '../icons/Icon.jsx'
import styles from './WordGuessGame.module.css'

const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const CYRILLIC = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('')

const speak = (text, lang = 'en') => {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = lang
  utt.rate = 0.9
  window.speechSynthesis.speak(utt)
}

export default function WordGuessGame({ card, onResult, language = 'en' }) {
  const { t } = useLanguage()
  const [guess, setGuess] = useState('')
  const [feedback, setFeedback] = useState(null)

  const letters = language === 'ru' ? CYRILLIC : LATIN
  const rows = language === 'ru'
    ? [letters.slice(0, 12), letters.slice(12, 23), letters.slice(23)]
    : [letters.slice(0, 9), letters.slice(9, 18), letters.slice(18)]

  const appendLetter = (l) => setGuess(g => g + l)

  const handleCheck = () => {
    const correct = guess.trim().toLowerCase() === card.term.toLowerCase()
    setFeedback(correct ? 'correct' : 'wrong')
    if (correct) {
      setTimeout(() => {
        setGuess('')
        setFeedback(null)
        onResult(true)
      }, 900)
    }
  }

  const handleSkip = () => {
    setGuess('')
    setFeedback(null)
    onResult(false)
  }

  return (
    <div className={styles.wrap}>
      <div className={`eq-card ${styles.clue}`}>
        <span className={`eq-eyebrow ${styles.clueLabel}`}>Definition</span>
        <div className={styles.clueRow}>
          <p className={styles.clueText}>{card.definition}</p>
          <button
            type="button"
            className={`eq-chip ${styles.speakBtn}`}
            onClick={() => speak(card.definition, language)}
            title="Read aloud"
          ><Icon name="speaker" size={18} /></button>
        </div>
      </div>

      <div className={styles.inputRow}>
        <input
          className={`${styles.input} ${feedback ? styles[feedback] : ''}`}
          value={guess}
          onChange={e => { setGuess(e.target.value); setFeedback(null) }}
          placeholder="Type your answer…"
          onKeyDown={e => e.key === 'Enter' && handleCheck()}
          autoFocus
        />
        <button
          type="button"
          className={`eq-btn ${styles.checkBtn}`}
          onClick={handleCheck}
          disabled={!guess.trim()}
        >{t('eq.check')}</button>
      </div>

      {feedback === 'correct' && <p className={styles.feedCorrect}>✓ Correct!</p>}
      {feedback === 'wrong' && <p className={styles.feedWrong}>✗ Try again or skip</p>}

      <div className={`eq-card ${styles.letterGrid}`}>
        {rows.map((row, ri) => (
          <div key={ri} className={styles.row}>
            {row.map(l => (
              <button key={l} type="button" className={styles.tile} onClick={() => appendLetter(l)}>{l}</button>
            ))}
          </div>
        ))}
      </div>

      <div className={styles.actions}>
        <button type="button" className={`eq-chip ${styles.skipBtn}`} onClick={handleSkip}>Skip →</button>
        {guess && (
          <button type="button" className={`eq-chip ${styles.clearBtn}`} onClick={() => { setGuess(''); setFeedback(null) }}>
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
