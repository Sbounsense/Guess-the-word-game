import { useState, useMemo, useEffect } from 'react'
import { shuffle } from '../../utils/shuffle.js'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Icon from '../icons/Icon.jsx'
import styles from './MultipleChoice.module.css'

const LETTERS = ['A', 'B', 'C', 'D']

const speak = (text, lang = 'en') => {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utt = new SpeechSynthesisUtterance(text)
  utt.lang = lang
  utt.rate = 0.9
  window.speechSynthesis.speak(utt)
}

/* Cards have no hint field — build a language-neutral mask:
   first letter + one blank per remaining letter ("B _ _ _ _"). */
const maskTerm = (term = '') =>
  term
    .split('')
    .map((ch, i) => (i === 0 ? ch.toUpperCase() : ch === ' ' ? ' ' : '_'))
    .join(' ')

export default function MultipleChoice({
  card,
  allCards,
  onResult,
  language = 'en',
  index = 0,
  total = 1,
  combo = 0,
  onCheck,
  onExit,
  deckTitle = '',
  deckEmoji = 'book',
  deckColor = 'var(--primary)',
  timeLeft = null,
  reviewingMistakes = false,
}) {
  const { t } = useLanguage()
  const [selected, setSelected] = useState(null)
  const [checked, setChecked] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [gained, setGained] = useState(0)
  const [showXp, setShowXp] = useState(false)

  const options = useMemo(() => {
    const distractors = allCards
      .filter(c => c.id !== card.id)
      .map(c => c.term)
      .filter((tm, i, arr) => arr.indexOf(tm) === i)
    const shuffled = shuffle(distractors).slice(0, 3)
    return shuffle([card.term, ...shuffled])
  }, [card, allCards])

  // New card → fresh question state
  useEffect(() => {
    setSelected(null)
    setChecked(false)
    setFlipped(false)
    setShowXp(false)
  }, [card])

  useEffect(() => {
    if (!showXp) return
    const id = setTimeout(() => setShowXp(false), 900)
    return () => clearTimeout(id)
  }, [showXp])

  const isCorrect = checked && selected === card.term
  const isLast = index + 1 >= total
  const progress = total > 0 ? (index / total) * 100 : 0

  const handleCheck = () => {
    if (selected == null || checked) return
    const correct = selected === card.term
    if (correct) {
      setGained(10 + Math.min(combo, 5) * 2)
      setShowXp(true)
    }
    setChecked(true)
    onCheck?.(correct)
  }

  const handleContinue = () => {
    onResult(selected === card.term)
  }

  const optionState = (opt) => {
    if (!checked) return selected === opt ? 'sel' : ''
    if (opt === card.term) return 'right'
    if (opt === selected) return 'wrong'
    return 'dim'
  }

  return (
    <div className={`eq ${styles.screen}`}>
      {/* ── fixed top bar ── */}
      <div className={styles.topbar}>
        <div className={styles.barInner}>
          <button type="button" className={styles.exit} onClick={onExit} aria-label="Exit">✕</button>
          <div className={`eq-track ${styles.track}`}>
            <div className="eq-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className={`display ${styles.combo} ${combo > 1 ? styles.comboHot : ''}`}>
            <span key={combo} style={combo > 1 ? { display: 'inline-block', animation: 'eq-flame .6s ease' } : undefined}><Icon name="flame" size={16} style={{ display: 'inline-block', verticalAlign: '-3px' }} /></span>
            {' '}{combo}
          </div>
        </div>
      </div>

      {/* ── scrollable body ── */}
      <div className={styles.body}>
        <div className={styles.inner}>
          {reviewingMistakes && (
            <div className={styles.mistakeChip}>🔁 Reviewing mistakes only</div>
          )}

          {timeLeft !== null && (
            <div className={styles.timerRow}>
              <div className={styles.timerTrack}>
                <div
                  className={`${styles.timerFill} ${timeLeft <= 3 ? styles.timerFillLow : ''}`}
                  style={{ width: `${(timeLeft / 10) * 100}%` }}
                />
              </div>
              <span className={`${styles.timerNum} ${timeLeft <= 3 ? styles.timerNumLow : ''}`}>{timeLeft}s</span>
            </div>
          )}

          <div className={`eq-eyebrow ${styles.eyebrow}`} style={{ color: deckColor, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon name={deckEmoji} size={14} /> {deckTitle} · {index + 1} of {total}
          </div>
          <h2 className={styles.title}>{t('eq.whichWord')}</h2>

          {/* prompt card (flippable for a hint) */}
          <div
            className={`eq-card eq-tap ${styles.prompt}`}
            onClick={() => !checked && setFlipped(f => !f)}
          >
            {!flipped ? (
              <div>
                <p className={styles.definition}>“{card.definition}”</p>
                <button
                  type="button"
                  className={`eq-chip ${styles.hear}`}
                  onClick={(e) => { e.stopPropagation(); speak(card.term, language) }}
                >
                  <Icon name="speaker" size={14} style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5 }} /> {t('eq.hearWord')}
                </button>
              </div>
            ) : (
              <div className="eq-pop">
                <div className={`eq-eyebrow ${styles.hintLabel}`} style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Icon name="bulb" size={13} /> {t('eq.hint')}</div>
                <p className={styles.hintText}>{card.hint || maskTerm(card.term)}</p>
              </div>
            )}
            <span className={styles.cornerTag}>{flipped ? t('eq.tapBack') : t('eq.tapHint')}</span>
          </div>

          {/* options */}
          <div className={styles.options}>
            {options.map((opt, i) => {
              const st = optionState(opt)
              return (
                <button
                  key={`${opt}-${i}`}
                  type="button"
                  disabled={checked}
                  className={`${styles.option} ${st ? styles[st] : ''}`}
                  onClick={() => setSelected(opt)}
                >
                  <span className={styles.letter}>
                    {st === 'right' ? '✓' : st === 'wrong' ? '✕' : LETTERS[i]}
                  </span>
                  <span className={styles.optText}>{opt}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* floating XP gain */}
      {showXp && (
        <div className={styles.xpFloat}>
          <span className={`display ${styles.xpFloatText}`} style={{ display: 'inline-block', animation: 'eq-xp-pop 0.9s ease forwards' }}>
            +{gained} XP
          </span>
        </div>
      )}

      {/* ── fixed footer ── */}
      <div className={`${styles.footer} ${checked ? (isCorrect ? styles.footerGood : styles.footerBad) : ''}`}>
        <div className={styles.footerInner}>
          {checked && (
            <div className={`eq-rise ${styles.feedback}`}>
              <div className={`${styles.fbIcon} ${isCorrect ? styles.fbIconGood : styles.fbIconBad}`}>
                {isCorrect ? '✓' : '✕'}
              </div>
              <div>
                <div className={`display ${styles.fbTitle} ${isCorrect ? styles.fbTextGood : styles.fbTextBad}`}>
                  {isCorrect ? t('eq.niceWork') : t('eq.notQuite')}
                </div>
                <div className={`${styles.fbSub} ${isCorrect ? styles.fbTextGood : styles.fbTextBad}`}>
                  {isCorrect ? t('eq.xpGained', { xp: gained }) : t('eq.answer', { term: card.term })}
                </div>
              </div>
            </div>
          )}
          {!checked ? (
            <button type="button" className="eq-btn" disabled={selected == null} onClick={handleCheck}>
              {t('eq.check')}
            </button>
          ) : (
            <button type="button" className={`eq-btn ${isCorrect ? 'success' : ''}`} onClick={handleContinue}>
              {isLast ? t('eq.finish') : t('eq.continue')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
