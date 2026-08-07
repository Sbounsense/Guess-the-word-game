import { useState, useRef, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { shuffle } from '../../utils/shuffle.js'
import { genId } from '../../utils/id.js'
import { scheduleReview, isDue } from '../../utils/spacedRepetition.js'
import { BADGE_DEFS } from '../../data/badges.js'
import MatchingGame from '../../components/game/MatchingGame.jsx'
import WordGuessGame from '../../components/game/WordGuessGame.jsx'
import FlashcardFlip from '../../components/game/FlashcardFlip.jsx'
import MultipleChoice from '../../components/game/MultipleChoice.jsx'
import { Confetti, CountUp } from '../../components/ui/EqKit.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './StudySession.module.css'

const MODES = [
  { id: 'word_guess', label: 'Word Guess', icon: '🔡', desc: 'Type the answer using letter tiles',      soft: 'var(--sky-soft)' },
  { id: 'flashcard',  label: 'Flashcard',  icon: '🃏', desc: 'Flip cards and self-rate your knowledge', soft: 'var(--primary-soft)' },
  { id: 'quiz',       label: 'Quiz',       icon: 'check', desc: 'Pick the right answer from 4 choices',    soft: 'var(--success-soft)' },
  { id: 'timed',      label: 'Timed',      icon: '⏱️', desc: 'Race the clock — 10 seconds per card',    soft: 'var(--gold-soft)' },
  { id: 'matching',   label: 'Matching',   icon: '🔗', desc: 'Connect each term to its definition',     soft: 'var(--pink-soft)' },
]

export default function StudySession() {
  const { deckId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { getDeck, saveProgress, getSubjects, getCardReviews, saveCardReview } = useData()
  const { currentUser } = useAuth()
  const { recordSession, toast, newBadges, dismissBadges } = useGamification()
  const { t } = useLanguage()

  const deck = getDeck(deckId)
  const [mode, setMode] = useState(null)
  const [cards, setCards] = useState([])
  const [idx, setIdx] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [combo, setCombo] = useState(0)
  const [done, setDone] = useState(false)
  const [sessionResult, setSessionResult] = useState(null)
  const [timeLeft, setTimeLeft] = useState(null)
  const timerRef = useRef(null)
  const [wrongCards, setWrongCards] = useState([])
  const [reviewingMistakes, setReviewingMistakes] = useState(false)

  // Smart Review (?cards=due): only cards whose spaced-repetition schedule
  // says they are due today (or overdue).
  const reviewOnly = searchParams.get('cards') === 'due'
  const myReviews  = (getCardReviews() || []).filter(r => r.deck_id === deckId && r.student_id === currentUser.id)
  const sessionCards = reviewOnly
    ? (deck?.cards || []).filter((_, i) => isDue(myReviews.find(r => r.card_index === i)))
    : (deck?.cards || [])

  // Reschedule a card after it was answered (SM-2 lite). Fire-and-forget —
  // never blocks the game loop. Matching mode has no per-card results.
  const recordCardReview = (card, wasCorrect) => {
    const origIndex = (deck.cards || []).indexOf(card)
    if (origIndex === -1) return
    const prev = myReviews.find(r => r.card_index === origIndex)
    saveCardReview({
      studentId: currentUser.id,
      deckId,
      cardIndex: origIndex,
      ...scheduleReview(prev, wasCorrect),
    })
  }

  const startSession = (selectedMode) => {
    const deckCards = sessionCards
    if (deckCards.length === 0) return
    setMode(selectedMode)
    setCards(shuffle(deckCards))
    setIdx(0)
    setCorrect(0)
    setCombo(0)
    setDone(false)
    setSessionResult(null)
    setWrongCards([])
    setReviewingMistakes(false)
    if (selectedMode === 'timed') {
      setTimeLeft(10)
    }
  }

  const startMistakesReview = () => {
    setCards(wrongCards)
    setWrongCards([])
    setIdx(0)
    setCorrect(0)
    setCombo(0)
    setDone(false)
    setSessionResult(null)
    setReviewingMistakes(true)
    if (mode === 'timed') setTimeLeft(10)
    // keep current mode
  }

  useEffect(() => {
    if (mode !== 'timed' || done || timeLeft === null) return
    if (timeLeft <= 0) {
      setCombo(0)
      handleResult(false)
      return
    }
    timerRef.current = setTimeout(() => setTimeLeft(tl => tl - 1), 1000)
    return () => clearTimeout(timerRef.current)
  }, [timeLeft, mode, done])

  // Called by the quiz the moment an answer is checked: keep the combo
  // streak alive (or break it) and pause the timed countdown for feedback.
  const handleCheck = (wasCorrect) => {
    setCombo(c => (wasCorrect ? c + 1 : 0))
    if (mode === 'timed') {
      clearTimeout(timerRef.current)
      setTimeLeft(null)
    }
  }

  const handleResult = async (wasCorrect) => {
    recordCardReview(cards[idx], wasCorrect)
    if (!wasCorrect) {
      setWrongCards(prev => [...prev, cards[idx]])
    }
    const newCorrect = correct + (wasCorrect ? 1 : 0)
    if (idx + 1 >= cards.length) {
      const total = cards.length
      const isPerfect = newCorrect === total
      const result = await recordSession(currentUser.id, { correct: newCorrect, total, isPerfect })
      await saveProgress({
        id: genId('prog'),
        userId: currentUser.id,
        deckId,
        sessionDate: new Date().toISOString().slice(0, 10),
        score: newCorrect,
        total,
        xpEarned: result.xp,
        mode,
      })
      setSessionResult({ correct: newCorrect, total, xp: result.xp })
      setDone(true)
    } else {
      setCorrect(newCorrect)
      if (mode === 'timed') setTimeLeft(10)
      setIdx(i => i + 1)
    }
  }

  if (!deck) return <div className={`eq ${styles.eqPage}`}><p className="eq-pad">Deck not found.</p></div>

  const returnTo = searchParams.get('from') || '/student'
  const subject = (getSubjects() || []).find(s => s.id === deck.subjectId)
  const subjEmoji = subject?.icon || 'book'
  const subjColor = subject?.color || 'var(--primary)'
  const isQuiz = mode === 'quiz' || mode === 'timed'

  const acc = sessionResult && sessionResult.total > 0
    ? Math.round((sessionResult.correct / sessionResult.total) * 100)
    : 0
  const perfect = !!sessionResult && sessionResult.total > 0 && sessionResult.correct === sessionResult.total
  const firstName = (currentUser?.name || '').split(' ')[0]

  return (
    <div className={`eq ${styles.eqPage}`}>
      {toast && (
        <div className={styles.toast}>+{toast.xp} XP</div>
      )}

      {newBadges.length > 0 && (
        <div className={styles.badgeToast} onClick={dismissBadges}>
          <div className={styles.badgeInner}>
            <Icon name="medal" size={18} style={{ display: 'inline-block', verticalAlign: '-4px', marginRight: 6 }} /> Badge Earned! {newBadges.map(id => BADGE_DEFS.find(b => b.id === id)?.name || id).join(', ')}
            <span className={styles.dismiss}>Tap to dismiss</span>
          </div>
        </div>
      )}

      {/* ── mode selection ── */}
      {!mode && !done && (
        <div className={`eq-pad ${styles.modeSelect}`}>
          <div className="eq-eyebrow" style={{ color: subjColor, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon name={subjEmoji} size={14} /> {subject?.label || subject?.name || 'Deck'} · {sessionCards.length} {reviewOnly ? 'cards due' : 'cards'}
          </div>
          <h1 className={styles.deckTitle}>
            {reviewOnly ? <><Icon name="quiz" size={22} style={{ display: 'inline-block', verticalAlign: '-4px', marginRight: 8 }} /> Smart Review · {deck.title}</> : deck.title}
          </h1>
          {sessionCards.length === 0 ? (
            <p className={styles.emptyMsg}>
              {reviewOnly
                ? 'No cards due in this deck right now — great job staying on top of your reviews! 🎉'
                : 'This deck has no cards yet. Come back when the teacher adds some!'}
            </p>
          ) : (
            <>
              <p className={`eq-muted ${styles.pickLabel}`}>Choose a study mode</p>
              <div className={`${styles.modeList} eq-stagger`}>
                {MODES.map(m => (
                  <button key={m.id} type="button" className={`eq-card eq-tap ${styles.modeCard}`} onClick={() => startSession(m.id)}>
                    <span className={styles.modeIcon} style={{ background: m.soft }}><Icon name={m.icon} size={22} /></span>
                    <span className={styles.modeText}>
                      <span className={styles.modeName}>{m.label}</span>
                      <span className={styles.modeDesc}>{m.desc}</span>
                    </span>
                    <span className={styles.chev}>›</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <button type="button" className={`eq-btn ghost ${styles.backBtn}`} onClick={() => navigate(returnTo)}>← Back</button>
        </div>
      )}

      {/* ── quiz / timed — full-screen eq game ── */}
      {isQuiz && !done && cards[idx] && (
        <MultipleChoice
          card={cards[idx]}
          allCards={deck.cards}
          onResult={handleResult}
          language={deck.language || 'en'}
          index={idx}
          total={cards.length}
          combo={combo}
          onCheck={handleCheck}
          onExit={() => navigate(returnTo)}
          deckTitle={deck.title}
          deckEmoji={subjEmoji}
          deckColor={subjColor}
          timeLeft={mode === 'timed' ? timeLeft : null}
          reviewingMistakes={reviewingMistakes}
        />
      )}

      {/* ── word guess / flashcard — eq look ── */}
      {mode && !done && !isQuiz && mode !== 'matching' && (
        <div className={`eq-pad ${styles.session}`}>
          {reviewingMistakes && (
            <div className={styles.mistakeBanner}>🔁 Reviewing mistakes only</div>
          )}
          <div className={styles.progress}>
            <span>{deck.title}</span>
            <span>{idx + 1} / {cards.length}</span>
          </div>
          <div className={`eq-track ${styles.sessionTrack}`}>
            <div className="eq-fill" style={{ width: `${((idx) / cards.length) * 100}%` }} />
          </div>

          {mode === 'word_guess' && (
            <WordGuessGame card={cards[idx]} onResult={handleResult} language={deck.language || 'en'} />
          )}
          {mode === 'flashcard' && (
            <FlashcardFlip card={cards[idx]} onResult={handleResult} />
          )}
        </div>
      )}

      {mode === 'matching' && !done && (
        <div className={`eq-pad ${styles.session}`}>
          <MatchingGame
            cards={cards}
            onComplete={async (correctCount, total) => {
              const result = await recordSession(currentUser.id, { correct: correctCount, total, isPerfect: correctCount === total })
              await saveProgress({ id: genId('prog'), userId: currentUser.id, deckId, sessionDate: new Date().toISOString().slice(0, 10), score: correctCount, total, xpEarned: result.xp, mode })
              setSessionResult({ correct: correctCount, total, xp: result.xp })
              setDone(true)
            }}
          />
        </div>
      )}

      {/* ── celebration ── */}
      {done && sessionResult && (
        <div className={styles.resultWrap}>
          <Confetti run count={perfect ? 90 : 64} />
          <div className={styles.resultInner}>
            <div className={styles.resultHero}>
              <div className={`eq-pop ${styles.resultEmoji}`}>{perfect ? <Icon name="trophy" size={96} style={{ margin: '0 auto' }} /> : '🎉'}</div>
              <div className={`eq-eyebrow eq-rise ${styles.resultEyebrow}`}>{t('eq.lessonComplete')}</div>
              <h1 className={`eq-rise ${styles.resultTitle}`}>
                {perfect ? t('eq.perfectScore') : t('eq.greatJob', { name: firstName })}
              </h1>
              <p className={`eq-muted eq-rise ${styles.resultSub}`}>{t('eq.encouragement')}</p>

              <div className={`eq-rise ${styles.statRow}`}>
                <div className={`eq-card ${styles.statCard}`}>
                  <div className={styles.statTile} style={{ background: 'var(--gold-soft)' }}><Icon name="star" size={22} /></div>
                  <div className={`display ${styles.statValue}`} style={{ color: 'var(--gold)' }}>
                    <CountUp to={sessionResult.xp} prefix="+" dur={1100} />
                  </div>
                  <div className={`eq-muted ${styles.statLabel}`}>{t('eq.xpEarned')}</div>
                </div>
                <div className={`eq-card ${styles.statCard}`}>
                  <div className={styles.statTile} style={{ background: 'var(--success-soft)' }}><Icon name="target" size={22} /></div>
                  <div className={`display ${styles.statValue}`} style={{ color: 'var(--success)' }}>{acc}%</div>
                  <div className={`eq-muted ${styles.statLabel}`}>{t('eq.accuracy')}</div>
                </div>
                <div className={`eq-card ${styles.statCard}`}>
                  <div className={styles.statTile} style={{ background: 'var(--sky-soft)' }}><Icon name="check" size={22} /></div>
                  <div className={`display ${styles.statValue}`} style={{ color: 'var(--sky)' }}>
                    {sessionResult.correct}/{sessionResult.total}
                  </div>
                  <div className={`eq-muted ${styles.statLabel}`}>{t('eq.correct')}</div>
                </div>
              </div>

              {wrongCards.length > 0 && (
                <button type="button" className={styles.mistakesBtn} onClick={startMistakesReview}>
                  🔁 Review {wrongCards.length} Mistake{wrongCards.length > 1 ? 's' : ''}
                </button>
              )}
            </div>

            <div className={styles.resultActions}>
              <button type="button" className="eq-btn success" onClick={() => navigate(returnTo)}>
                {t('eq.claimXp', { xp: sessionResult.xp })}
              </button>
              <button type="button" className="eq-btn ghost" onClick={() => startSession(mode)}>
                {t('eq.practiceAgain')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
