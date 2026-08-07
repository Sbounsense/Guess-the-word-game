import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import { Ring, Confetti } from '../../components/ui/EqKit.jsx'
import { useTestGuard } from '../../hooks/useTestGuard.js'
import { reportLiveAnswer, JOINED_SENTINEL, SUBMITTED_SENTINEL } from '../../utils/liveReport.js'
import Icon from '../../components/icons/Icon.jsx'
import styles from './MonthlyTestSession.module.css'

const LETTERS = ['A', 'B', 'C', 'D']

function checkCorrect(q, answer) {
  if (q.type === 'multiple_choice') return Number(answer) === q.correct
  if (q.type === 'gap_fill') return answer?.trim().toLowerCase() === (q.answer || '').trim().toLowerCase()
  if (q.type === 'true_false') return String(answer) === String(q.correct)
  return false
}

export default function MonthlyTestSession() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { getMonthlyTests, getMonthlyTestResults, saveMonthlyTestResult } = useData()

  const test           = getMonthlyTests().find(t => t.id === testId)
  const existingResult = getMonthlyTestResults().find(r => r.test_id === testId && r.student_id === currentUser.id)

  const storageKey = `mt_start_${testId}_${currentUser.id}`

  const startedAt = useRef((() => {
    if (existingResult) return Date.now()
    const stored = localStorage.getItem(storageKey)
    if (stored && !Number.isNaN(Number(stored))) return Number(stored)
    const now = Date.now()
    localStorage.setItem(storageKey, String(now))
    return now
  })())

  const sections  = test?.sections || []
  const timeLimit = test?.time_limit || 3600
  const elapsed   = Math.round((Date.now() - startedAt.current) / 1000)
  const initialTimeLeft = existingResult ? 0 : Math.max(0, timeLimit - elapsed)

  const [activeSection, setActiveSection] = useState(0)
  const [answers, _setAnswers] = useState({})
  const answersRef = useRef({})
  const setAnswers = (updater) => {
    _setAnswers(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      answersRef.current = next
      return next
    })
  }

  const setAnswer = (sectionId, qi, value) => {
    setAnswers(prev => ({ ...prev, [sectionId]: { ...(prev[sectionId] || {}), [qi]: value } }))
  }

  const [timeLeft, setTimeLeft]   = useState(initialTimeLeft)
  const [result, setResult]       = useState(existingResult || null)
  const [submitting, setSubmitting] = useState(false)
  const hasSubmitted = useRef(!!existingResult)
  const timerRef     = useRef(null)

  // ── Anti-cheat guard ─────────────────────────────────────────────────────
  // Leaving the page during the test blocks it and notifies the teacher.
  // The timer freezes while blocked and resumes from where it stopped.
  const timeLeftRef = useRef(initialTimeLeft)
  timeLeftRef.current = timeLeft
  const { blocked, block, clearGuard } = useTestGuard({
    testId,
    testType: 'monthly',
    studentId: currentUser.id,
    active: !!test && !result,
    getTimeLeft: () => timeLeftRef.current,
    onResume: (resumeTimeLeft) => {
      const tl = Math.max(0, resumeTimeLeft ?? timeLeftRef.current)
      const newStart = Date.now() - (timeLimit - tl) * 1000
      startedAt.current = newStart
      localStorage.setItem(storageKey, String(newStart))
      setTimeLeft(tl)
    },
  })

  // ── Live monitor reporting ───────────────────────────────────────────────
  // Sections are flattened into one continuous question index so the
  // teacher's live view can render a single dot row per student.
  const flatIndex = (sectionId, qi) => {
    let n = 0
    for (const s of sections) {
      if (s.id === sectionId) return n + qi
      n += (s.questions || []).length
    }
    return qi
  }
  const reportAnswer = (section, qi, value) => {
    const q = (section.questions || [])[qi]
    if (q) reportLiveAnswer({
      testId, student: currentUser,
      questionIndex: flatIndex(section.id, qi),
      answer: value, isCorrect: checkCorrect(q, value),
    })
  }

  // Tell the teacher's live monitor we joined (once, only for an active test)
  useEffect(() => {
    if (test && !hasSubmitted.current) {
      reportLiveAnswer({ testId, student: currentUser, questionIndex: JOINED_SENTINEL })
    }
  }, [])

  // countdown (paused while the test is blocked)
  useEffect(() => {
    if (hasSubmitted.current || blocked) return
    if (timeLeft <= 0) { doSubmit(answersRef.current); return }
    timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000)
    return () => clearTimeout(timerRef.current)
  }, [timeLeft, blocked])

  const doSubmit = async (finalAnswers) => {
    if (hasSubmitted.current) return
    hasSubmitted.current = true
    clearTimeout(timerRef.current)
    setSubmitting(true)

    let totalCorrect = 0
    let totalQuestions = 0
    const sectionScores = {}

    sections.forEach(section => {
      const qs = section.questions || []
      let sCorrect = 0
      qs.forEach((q, qi) => {
        if (checkCorrect(q, finalAnswers[section.id]?.[qi])) sCorrect++
      })
      const pct = qs.length ? Math.round((sCorrect / qs.length) * 100) : 0
      sectionScores[section.id] = { score: pct, total: qs.length, correct: sCorrect }
      totalCorrect   += sCorrect
      totalQuestions += qs.length
    })

    const score     = totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0
    const timeTaken = Math.round((Date.now() - startedAt.current) / 1000)

    await saveMonthlyTestResult({
      id: genId('mtr'),
      test_id: testId,
      student_id: currentUser.id,
      answers: finalAnswers,
      section_scores: sectionScores,
      score,
      total: totalQuestions,
      time_taken: timeTaken,
    })

    reportLiveAnswer({ testId, student: currentUser, questionIndex: SUBMITTED_SENTINEL })
    localStorage.removeItem(storageKey)
    clearGuard()
    setResult({ score, total: totalQuestions, answers: finalAnswers, sectionScores, correct: totalCorrect })
    setSubmitting(false)
  }

  if (!test) return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.centered}>
        <div className={`eq-float ${styles.bigEmoji}`}><Icon name="owl" size={56} style={{ color: "var(--primary)" }} /></div>
        <p className="eq-muted">Test not found.</p>
        <button type="button" className={`eq-btn ghost ${styles.autoBtn}`} onClick={() => navigate('/student')}>
          Back to Dashboard
        </button>
      </div>
    </div>
  )

  if (result) {
    localStorage.removeItem(storageKey)
    const pct = result.score ?? 0
    // A result loaded from the DB uses snake_case (section_scores) and has no
    // `correct` field — normalize so revisiting a finished test shows real numbers.
    const resultSectionScores = result.sectionScores || result.section_scores || {}
    const resultCorrect = result.correct ?? sections.reduce((sum, s) =>
      sum + (s.questions || []).reduce((c, q, qi) =>
        c + (checkCorrect(q, result.answers?.[s.id]?.[qi]) ? 1 : 0), 0), 0)
    const heroColor = pct >= 70 ? 'var(--success)' : pct >= 50 ? 'var(--gold)' : 'var(--error)'
    return (
      <div className={`eq ${styles.page}`}>
        {pct >= 70 && <Confetti />}
        <div className={styles.inner}>
          <div className={`eq-card eq-rise ${styles.resultCard}`}>
            <div className={`eq-pop ${styles.resultIcon}`}>{pct >= 70 ? <Icon name="trophy" size={48} /> : pct >= 50 ? '📊' : '💪'}</div>
            <div className={`eq-eyebrow ${styles.resultEyebrow}`}>📅 Monthly Test</div>
            <h1 className={styles.resultTitle}>Monthly Test Complete!</h1>

            <div className={styles.scoreHero}>
              <Ring pct={pct} size={130} stroke={12} color={heroColor}>
                <span className={`display ${styles.scoreNum}`} style={{ color: heroColor }}>
                  {pct}<span className={styles.scorePct}>%</span>
                </span>
              </Ring>
            </div>
            <p className={`eq-muted ${styles.scoreSub}`}>{resultCorrect} / {result.total} correct</p>

            <div className={styles.sectionBreakdown}>
              {sections.map(section => {
                const ss  = resultSectionScores[section.id] || {}
                const sPct = ss.score ?? 0
                return (
                  <div key={section.id} className={styles.sectionResult}>
                    <div className={styles.sectionResultTitle}>{section.title || 'Section'}</div>
                    <div className={`eq-track ${styles.sectionResultBar}`}>
                      <div className={styles.sectionResultFill} style={{
                        width: `${sPct}%`,
                        background: sPct >= 70 ? 'var(--success)' : sPct >= 50 ? 'var(--gold)' : 'var(--error)',
                      }} />
                    </div>
                    <div className={styles.sectionResultScore}>{ss.correct ?? 0}/{ss.total ?? 0} · {sPct}%</div>
                  </div>
                )
              })}
            </div>

            {sections.map(section => {
              const qs = section.questions || []
              if (!qs.length) return null
              return (
                <div key={section.id} className={styles.reviewSection}>
                  <div className={`eq-eyebrow ${styles.reviewSectionTitle}`}>{section.title || 'Section'}</div>
                  <div className={styles.reviewList}>
                    {qs.map((q, qi) => {
                      const a = result.answers?.[section.id]?.[qi]
                      const ok = checkCorrect(q, a)
                      const correctAns = q.type === 'multiple_choice'
                        ? q.options[q.correct]
                        : q.type === 'gap_fill' ? q.answer : String(q.correct)
                      return (
                        <div key={qi} className={`${styles.reviewItem} ${ok ? styles.reviewOk : styles.reviewBad}`}>
                          <span className={`${styles.reviewIcon} ${ok ? styles.reviewIconOk : styles.reviewIconBad}`}>
                            {ok ? '✓' : '✕'}
                          </span>
                          <div>
                            <div className={styles.reviewQText}>{q.text}</div>
                            {!ok && <div className={styles.reviewCorrect}>Correct: <strong>{correctAns}</strong></div>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}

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
        <div className={`eq-float ${styles.bigEmoji}`}><Icon name="owl" size={56} style={{ color: "var(--primary)" }} /></div>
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
  const timeWarning   = timeLeft <= 120
  const timePct       = timeLimit > 0 ? (timeLeft / timeLimit) * 100 : 0
  const currentSection = sections[activeSection] || sections[0]
  const totalQs       = sections.reduce((sum, s) => sum + s.questions.length, 0)
  const totalAnswered = sections.reduce((sum, s) => sum + Object.keys(answers[s.id] || {}).length, 0)

  return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={`eq-eyebrow ${styles.eyebrow}`}>📅 Monthly Test</div>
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

        <div className={styles.sectionTabs}>
          {sections.map((section, si) => {
            const sAnswered = Object.keys(answers[section.id] || {}).length
            const sTotal    = section.questions.length
            const allDone   = sAnswered === sTotal && sTotal > 0
            return (
              <button
                key={section.id}
                type="button"
                className={`${styles.sectionTab} ${si === activeSection ? styles.sectionTabActive : ''} ${allDone ? styles.sectionTabDone : ''}`}
                onClick={() => setActiveSection(si)}
              >
                {allDone && <span className={styles.tabCheck}><Icon name="check" size={12} /></span>}
                <span>{section.title || `Section ${si + 1}`}</span>
                <span className={styles.tabCount}>{sAnswered}/{sTotal}</span>
              </button>
            )
          })}
        </div>

        {currentSection && (
          <div className={styles.questions}>
            <div className={styles.sectionHead}>
              <div className={`eq-eyebrow ${styles.sectionEyebrow}`}>
                Section {activeSection + 1} of {sections.length} · {currentSection.questions.length} questions
              </div>
              <h2 className={styles.sectionName}>{currentSection.title || `Section ${activeSection + 1}`}</h2>
            </div>

            {currentSection.questions.map((q, qi) => {
              const answer = (answers[currentSection.id] || {})[qi]
              return (
                <div key={qi} className={`eq-card ${styles.qBlock}`}>
                  <div className={styles.qMeta}>
                    <span className={`eq-eyebrow ${styles.qNum}`}>Question {qi + 1} / {currentSection.questions.length}</span>
                    {answer !== undefined && <span className={styles.answered}><Icon name="check" size={12} style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 4 }} /> Answered</span>}
                  </div>
                  <div className={styles.qText}>{q.text}</div>

                  {q.type === 'multiple_choice' && (
                    <div className={styles.options}>
                      {q.options.map((opt, oi) => (
                        <label key={oi} className={`${styles.optLabel} ${String(answer) === String(oi) ? styles.optSelected : ''}`}>
                          <input type="radio" name={`${currentSection.id}-q${qi}`} value={oi} checked={String(answer) === String(oi)}
                            onChange={() => { setAnswer(currentSection.id, qi, oi); reportAnswer(currentSection, qi, oi) }} />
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
                        value={answer || ''}
                        onChange={e => setAnswer(currentSection.id, qi, e.target.value)}
                        onBlur={e => { if (e.target.value.trim() !== '') reportAnswer(currentSection, qi, e.target.value) }}
                        placeholder="Type your answer…"
                        autoComplete="off"
                      />
                    </div>
                  )}

                  {q.type === 'true_false' && (
                    <div className={styles.tfOptions}>
                      {['true', 'false'].map(val => (
                        <label key={val} className={`${styles.tfBtn} ${answer === val ? styles.tfSelected : ''}`}>
                          <input type="radio" name={`${currentSection.id}-q${qi}`} value={val} checked={answer === val}
                            onChange={() => { setAnswer(currentSection.id, qi, val); reportAnswer(currentSection, qi, val) }} />
                          {val === 'true' ? '👍 True' : '👎 False'}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            <div className={styles.sectionNav}>
              {activeSection > 0 && (
                <button type="button" className={`eq-btn ghost ${styles.autoBtn}`} onClick={() => setActiveSection(activeSection - 1)}>
                  ← {sections[activeSection - 1]?.title || `Section ${activeSection}`}
                </button>
              )}
              <div style={{ flex: 1 }} />
              {activeSection < sections.length - 1 && (
                <button type="button" className={`eq-btn ghost ${styles.autoBtn}`} onClick={() => setActiveSection(activeSection + 1)}>
                  {sections[activeSection + 1]?.title || `Section ${activeSection + 2}`} →
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={styles.submitBar}>
        <div className={styles.submitInner}>
          <div className={styles.submitInfo}>
            <span className={styles.submitCount}>{totalAnswered} / {totalQs} answered</span>
            {totalAnswered < totalQs && <span className={styles.unansweredHint}>unanswered will be marked wrong</span>}
          </div>
          <button type="button" className={`eq-btn ${styles.autoBtn}`} onClick={() => doSubmit(answersRef.current)} disabled={submitting}>
            Submit Monthly Test
          </button>
        </div>
      </div>
    </div>
  )
}
