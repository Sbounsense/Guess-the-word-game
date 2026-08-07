import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import { Ring, Confetti } from '../../components/ui/EqKit.jsx'
import { useTestGuard } from '../../hooks/useTestGuard.js'
import { reportLiveAnswer, JOINED_SENTINEL, SUBMITTED_SENTINEL } from '../../utils/liveReport.js'
import Icon from '../../components/icons/Icon.jsx'
import styles from './WeeklyTestSession.module.css'

const LETTERS = ['A', 'B', 'C', 'D']

function checkCorrect(q, answer) {
  if (q.type === 'multiple_choice') return Number(answer) === q.correct
  if (q.type === 'gap_fill') return answer?.trim().toLowerCase() === (q.answer || '').trim().toLowerCase()
  if (q.type === 'true_false') return String(answer) === String(q.correct)
  return false
}

export default function WeeklyTestSession() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { getWeeklyTests, getWeeklyTestResults, saveWeeklyTestResult } = useData()

  const test           = getWeeklyTests().find(t => t.id === testId)
  const existingResult = getWeeklyTestResults().find(r => r.test_id === testId && r.student_id === currentUser.id)

  // ── Persistent timer ─────────────────────────────────────────────────────
  // Store the real wall-clock start time in localStorage so the countdown
  // continues even if the student closes or leaves the page.
  const storageKey = `wt_start_${testId}_${currentUser.id}`

  const startedAt = useRef((() => {
    if (existingResult) return Date.now()
    const stored = localStorage.getItem(storageKey)
    if (stored && !Number.isNaN(Number(stored))) return Number(stored)
    const now = Date.now()
    localStorage.setItem(storageKey, String(now))
    return now
  })())

  const timeLimit = test?.time_limit || 600
  const elapsed = Math.round((Date.now() - startedAt.current) / 1000)
  const initialTimeLeft = existingResult ? 0 : Math.max(0, timeLimit - elapsed)
  // ─────────────────────────────────────────────────────────────────────────

  const [answers, _setAnswers] = useState({})
  const answersRef = useRef({})
  const setAnswers = (updater) => {
    _setAnswers(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      answersRef.current = next
      return next
    })
  }

  const [timeLeft, setTimeLeft] = useState(initialTimeLeft)
  const [submitted, setSubmitted] = useState(!!existingResult)
  const [result, setResult] = useState(existingResult || null)
  const [submitting, setSubmitting] = useState(false)
  const hasSubmitted = useRef(!!existingResult)
  const timerRef = useRef(null)

  // ── Anti-cheat guard ─────────────────────────────────────────────────────
  // Leaving the page during the test blocks it and notifies the teacher.
  // The timer freezes while blocked and resumes from where it stopped.
  const timeLeftRef = useRef(initialTimeLeft)
  timeLeftRef.current = timeLeft
  const { blocked, block, clearGuard } = useTestGuard({
    testId,
    testType: 'weekly',
    studentId: currentUser.id,
    active: !!test && !submitted,
    getTimeLeft: () => timeLeftRef.current,
    onResume: (resumeTimeLeft) => {
      const tl = Math.max(0, resumeTimeLeft ?? timeLeftRef.current)
      const newStart = Date.now() - (timeLimit - tl) * 1000
      startedAt.current = newStart
      localStorage.setItem(storageKey, String(newStart))
      setTimeLeft(tl)
    },
  })

  // Tell the teacher's live monitor we joined (once, only for an active test)
  useEffect(() => {
    if (test && !hasSubmitted.current) {
      reportLiveAnswer({ testId, student: currentUser, questionIndex: JOINED_SENTINEL })
    }
  }, [])

  // Stream each answer to the live monitor as it is picked
  const answerAndReport = (i, value) => {
    setAnswers(a => ({ ...a, [i]: value }))
    const q = test?.questions?.[i]
    if (q) reportLiveAnswer({ testId, student: currentUser, questionIndex: i, answer: value, isCorrect: checkCorrect(q, value) })
  }

  // countdown (paused while the test is blocked)
  useEffect(() => {
    if (hasSubmitted.current || blocked) return
    if (timeLeft <= 0) {
      doSubmit(answersRef.current)
      return
    }
    timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000)
    return () => clearTimeout(timerRef.current)
  }, [timeLeft, blocked])

  const doSubmit = async (finalAnswers) => {
    if (hasSubmitted.current) return
    hasSubmitted.current = true
    clearTimeout(timerRef.current)
    setSubmitting(true)

    const qs = test?.questions || []
    let correct = 0
    qs.forEach((q, i) => {
      const a = finalAnswers[i]
      if (q.type === 'multiple_choice' && Number(a) === q.correct) correct++
      else if (q.type === 'gap_fill' && a?.trim().toLowerCase() === (q.answer || '').trim().toLowerCase()) correct++
      else if (q.type === 'true_false' && String(a) === String(q.correct)) correct++
    })
    const score = qs.length ? Math.round((correct / qs.length) * 100) : 0
    const timeTaken = Math.round((Date.now() - startedAt.current) / 1000)

    await saveWeeklyTestResult({
      id: genId('wtr'),
      test_id: testId,
      student_id: currentUser.id,
      answers: finalAnswers,
      score,
      total: qs.length,
      time_taken: timeTaken,
    })

    reportLiveAnswer({ testId, student: currentUser, questionIndex: SUBMITTED_SENTINEL })
    localStorage.removeItem(storageKey)
    clearGuard()
    setResult({ score, total: qs.length, answers: finalAnswers, correct })
    setSubmitted(true)
    setSubmitting(false)
  }

  if (!test) return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.centered}>
        <div className={`eq-float ${styles.bigEmoji}`}><Icon name="owl" size={56} style={{ color: 'var(--primary)' }} /></div>
        <p className="eq-muted">Test not found.</p>
        <button type="button" className={`eq-btn ghost ${styles.autoBtn}`} onClick={() => navigate('/student')}>
          Back to Dashboard
        </button>
      </div>
    </div>
  )

  // Results screen — also clean up any stale timer entry
  if (result) {
    localStorage.removeItem(storageKey)
    const qs = test.questions || []
    const correctCount = qs.reduce((sum, q, i) => {
      const a = result.answers?.[i]
      if (q.type === 'multiple_choice' && Number(a) === q.correct) return sum + 1
      if (q.type === 'gap_fill' && a?.trim().toLowerCase() === (q.answer || '').trim().toLowerCase()) return sum + 1
      if (q.type === 'true_false' && String(a) === String(q.correct)) return sum + 1
      return sum
    }, 0)
    const pct = result.score ?? (qs.length ? Math.round((correctCount / qs.length) * 100) : 0)
    const heroColor = pct >= 70 ? 'var(--success)' : pct >= 50 ? 'var(--gold)' : 'var(--error)'

    return (
      <div className={`eq ${styles.page}`}>
        {pct >= 70 && <Confetti />}
        <div className={styles.inner}>
          <div className={`eq-card eq-rise ${styles.resultCard}`}>
            <div className={`eq-pop ${styles.resultIcon}`}>{pct >= 70 ? <Icon name="trophy" size={48} /> : pct >= 50 ? '📊' : '💪'}</div>
            <div className={`eq-eyebrow ${styles.resultEyebrow}`}>📝 Weekly Test</div>
            <h1 className={styles.resultTitle}>Test Complete!</h1>

            <div className={styles.scoreHero}>
              <Ring pct={pct} size={130} stroke={12} color={heroColor}>
                <span className={`display ${styles.scoreNum}`} style={{ color: heroColor }}>
                  {pct}<span className={styles.scorePct}>%</span>
                </span>
              </Ring>
            </div>
            <p className={`eq-muted ${styles.scoreSub}`}>{correctCount} / {qs.length} correct</p>

            {qs.length > 0 && (
              <div className={styles.reviewList}>
                {qs.map((q, i) => {
                  const isCorrect = checkCorrect(q, result.answers?.[i])
                  const correctDisplay = q.type === 'multiple_choice'
                    ? q.options[q.correct]
                    : q.type === 'gap_fill'
                      ? q.answer
                      : String(q.correct)

                  return (
                    <div key={i} className={`${styles.reviewItem} ${isCorrect ? styles.reviewOk : styles.reviewBad}`}>
                      <span className={`${styles.reviewIcon} ${isCorrect ? styles.reviewIconOk : styles.reviewIconBad}`}>
                        {isCorrect ? '✓' : '✕'}
                      </span>
                      <div>
                        <div className={styles.reviewQText}>{q.text}</div>
                        {!isCorrect && (
                          <div className={styles.reviewCorrect}>Correct answer: <strong>{correctDisplay}</strong></div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <button type="button" className="eq-btn ghost" onClick={() => navigate('/student')}>
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (submitting) return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.centered}>
        <div className={`eq-float ${styles.bigEmoji}`}><Icon name="owl" size={56} style={{ color: 'var(--primary)' }} /></div>
        <p className="eq-muted">Submitting your answers…</p>
      </div>
    </div>
  )

  if (blocked) {
    const frozen = Math.max(0, block?.time_left ?? timeLeft)
    const fMins = String(Math.floor(frozen / 60)).padStart(2, '0')
    const fSecs = String(frozen % 60).padStart(2, '0')
    return (
      <div className={`eq ${styles.page}`}>
        <div className={styles.centered}>
          <div className={`eq-card ${styles.blockedCard}`}>
            <div className={styles.blockedIcon}>🚫</div>
            <h1 className={styles.blockedTitle}>Test Blocked</h1>
            <p className={styles.blockedText}>
              You left the test page. Your teacher has been notified and must
              unblock you before you can continue.
            </p>
            <div className={`eq-chip ${styles.blockedTimer}`}>⏸ {fMins}:{fSecs} — timer paused</div>
            <div className={styles.blockedWait}>
              <span className={styles.blockedDot} />
              Waiting for your teacher to unblock…
            </div>
          </div>
        </div>
      </div>
    )
  }

  const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const secs = String(timeLeft % 60).padStart(2, '0')
  const timeWarning = timeLeft <= 60
  const timePct = timeLimit > 0 ? (timeLeft / timeLimit) * 100 : 0
  const answeredCount = Object.keys(answers).length

  return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={`eq-eyebrow ${styles.eyebrow}`}>📝 Weekly Test</div>
            <h1 className={styles.testTitle}>{test.title}</h1>
            {test.description && <p className={`eq-muted ${styles.testDesc}`}>{test.description}</p>}
          </div>
          <div className={`eq-chip ${styles.timer} ${timeWarning ? styles.timerWarn : ''}`}>
            ⏱ {mins}:{secs}
          </div>
        </div>

        <div className={`eq-track ${styles.timerTrack}`}>
          <div
            className={`${styles.timerFill} ${timeWarning ? styles.timerFillWarn : ''}`}
            style={{ width: `${timePct}%` }}
          />
        </div>

        <div className={styles.questions}>
          {test.questions.map((q, i) => (
            <div key={i} className={`eq-card ${styles.qBlock}`}>
              <div className={styles.qMeta}>
                <span className={`eq-eyebrow ${styles.qNum}`}>Question {i + 1} / {test.questions.length}</span>
                {answers[i] !== undefined && <span className={styles.answered}><Icon name="check" size={12} style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 4 }} /> Answered</span>}
              </div>
              <div className={styles.qText}>{q.text}</div>

              {q.type === 'multiple_choice' && (
                <div className={styles.options}>
                  {q.options.map((opt, oi) => (
                    <label key={oi} className={`${styles.optLabel} ${String(answers[i]) === String(oi) ? styles.optSelected : ''}`}>
                      <input type="radio" name={`q${i}`} value={oi} checked={String(answers[i]) === String(oi)}
                        onChange={() => answerAndReport(i, oi)} />
                      <span className={styles.optLetter}>{LETTERS[oi]}</span>
                      <span className={styles.optText}>{opt || <em style={{ opacity:0.4 }}>—</em>}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === 'gap_fill' && (
                <div className={styles.gapWrap}>
                  <input
                    className={styles.gapInput}
                    value={answers[i] || ''}
                    onChange={e => setAnswers(a => ({ ...a, [i]: e.target.value }))}
                    onBlur={e => { if (e.target.value.trim() !== '') answerAndReport(i, e.target.value) }}
                    placeholder="Type your answer…"
                    autoComplete="off"
                  />
                </div>
              )}

              {q.type === 'true_false' && (
                <div className={styles.tfOptions}>
                  {['true', 'false'].map(val => (
                    <label key={val} className={`${styles.tfBtn} ${answers[i] === val ? styles.tfSelected : ''}`}>
                      <input type="radio" name={`q${i}`} value={val} checked={answers[i] === val}
                        onChange={() => answerAndReport(i, val)} />
                      {val === 'true' ? '👍 True' : '👎 False'}
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.submitBar}>
        <div className={styles.submitInner}>
          <div className={styles.submitInfo}>
            <span className={styles.submitCount}>{answeredCount} / {test.questions.length} answered</span>
            {answeredCount < test.questions.length && (
              <span className={styles.unansweredHint}>unanswered questions will be marked wrong</span>
            )}
          </div>
          <button type="button" className={`eq-btn ${styles.autoBtn}`} onClick={() => doSubmit(answersRef.current)} disabled={submitting}>
            Submit Test
          </button>
        </div>
      </div>
    </div>
  )
}
