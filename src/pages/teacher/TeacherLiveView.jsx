import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { supabase } from '../../lib/supabase.js'
import Icon from '../../components/icons/Icon.jsx'
import styles from './TeacherLiveView.module.css'

function answerLabel(q, answer) {
  if (answer === null || answer === undefined || answer === '') return '?'
  if (q.type === 'multiple_choice') {
    const idx = Number(answer)
    return q.options?.[idx] ?? `Opt ${answer}`
  }
  if (q.type === 'true_false') return String(answer) === 'true' ? 'True' : 'False'
  return String(answer)
}

export default function TeacherLiveView({ monthly = false }) {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { getWeeklyTests, getMonthlyTests, getTestBlocks, unblockTest } = useData()
  const { currentUser } = useAuth()
  const { t } = useLanguage()

  const test = (monthly ? getMonthlyTests() : getWeeklyTests()).find(t => t.id === testId)
  // Monthly tests have sections — flatten them into one continuous question
  // list, matching the flat indexes the student session reports.
  const questions = monthly
    ? (test?.sections || []).flatMap(s => s.questions || [])
    : (test?.questions || [])

  // Anti-cheat blocks for this test (live via DataContext realtime)
  const blockedBy = {}
  getTestBlocks().forEach(b => {
    if (b.test_id === testId && b.blocked) blockedBy[b.student_id] = b
  })

  // liveData: { [studentId]: { name, color, answers: { [qi]: { answer, is_correct, answered_at } } } }
  const [liveData, setLiveData] = useState({})
  const [feed, setFeed] = useState([])   // latest events, newest first
  const feedRef = useRef([])
  const [connected, setConnected] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  // Load existing answers on mount (or manual refresh)
  useEffect(() => {
    if (!testId) return
    setLoadError(null)
    supabase
      .from('live_test_answers')
      .select('*')
      .eq('test_id', testId)
      .then(({ data, error }) => {
        if (error) {
          setLoadError(error.message)
          return
        }
        setLiveData(buildLiveData(data || []))
      })
      .catch(err => {
        setLoadError(err?.message || 'Failed to load live data')
      })
  }, [testId, refreshKey])

  // Realtime subscription
  useEffect(() => {
    if (!testId) return

    const channel = supabase
      .channel(`live-test-${testId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'live_test_answers',
        filter: `test_id=eq.${testId}`,
      }, (payload) => {
        const row = payload.new
        if (!row) return

        setLiveData(prev => {
          const student = prev[row.student_id] || {
            name: row.student_name,
            color: row.avatar_color,
            answers: {},
          }
          const updated = {
            ...prev,
            [row.student_id]: {
              ...student,
              name: row.student_name || student.name,
              color: row.avatar_color || student.color,
              answers: {
                ...student.answers,
                [row.question_index]: {
                  answer: row.answer,
                  is_correct: row.is_correct,
                  answered_at: row.answered_at,
                },
              },
            },
          }
          return updated
        })

        // Add to feed (only real questions, not join sentinel)
        if (row.question_index >= 0) {
          const q = questions[row.question_index]
          const newEvent = {
            id: `${row.student_id}_${row.question_index}_${row.answered_at}`,
            studentName: row.student_name,
            color: row.avatar_color,
            qi: row.question_index,
            answer: q ? answerLabel(q, row.answer) : row.answer,
            is_correct: row.is_correct,
            ts: new Date(row.answered_at),
          }
          feedRef.current = [newEvent, ...feedRef.current].slice(0, 40)
          setFeed([...feedRef.current])
        }
      })
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED')
      })

    return () => { supabase.removeChannel(channel) }
  }, [testId, questions.length])

  if (!test) return (
    <div className={styles.page}>
      <button className={styles.back} onClick={() => navigate('/teacher')}>{t('teacher.backToDashboard')}</button>
      <p style={{ color: 'var(--outline)', marginTop: 32 }}>{t('teacher.hwNotFound')}</p>
    </div>
  )

  const students = Object.entries(liveData)
  // students who have joined (have the -1 sentinel row)
  const joined = students.filter(([, s]) => s.answers[-1] !== undefined)
  const totalQuestions = questions.length

  // stats
  const totalJoined = joined.length
  const allAnsweredCount = joined.filter(([, s]) =>
    s.answers[-2] !== undefined || questions.every((_, qi) => s.answers[qi] !== undefined)
  ).length
  const avgScore = joined.length
    ? Math.round(joined.reduce((sum, [, s]) => {
        const correct = questions.filter((_, qi) => s.answers[qi]?.is_correct).length
        return sum + (totalQuestions ? (correct / totalQuestions) * 100 : 0)
      }, 0) / joined.length)
    : null

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button className={styles.back} onClick={() => navigate('/teacher')}>{t('teacher.backToDashboard')}</button>
          <h1 className={styles.title}>{test.title}</h1>
          <div className={styles.titleMeta}>
            {monthly ? '📆 Monthly · ' : ''}{totalQuestions} {t('liveView.questions')} · {Math.round((test.time_limit || (monthly ? 3600 : 600)) / 60)} {t('liveView.min')}
          </div>
        </div>
        <div className={styles.headerRight}>
          <button className={styles.refreshBtn} onClick={() => setRefreshKey(k => k + 1)} title={t('liveView.refresh')}>↻</button>
          <div className={styles.statusPill}>
            <span className={`${styles.dot} ${connected ? styles.dotLive : styles.dotOff}`} />
            {connected ? t('liveView.live') : t('liveView.connecting')}
          </div>
        </div>
      </div>

      {loadError && (
        <div className={styles.errorBanner}>
          ⚠ {t('liveView.loadError')}: {loadError}
          <button className={styles.retryBtn} onClick={() => setRefreshKey(k => k + 1)}>{t('liveView.retry')}</button>
        </div>
      )}

      {/* Summary bar */}
      <div className={styles.summary}>
        <div className={styles.sumCard}>
          <span className={styles.sumVal}>{totalJoined}</span>
          <span className={styles.sumLabel}>{t('liveView.joined')}</span>
        </div>
        <div className={styles.sumCard}>
          <span className={styles.sumVal}>{allAnsweredCount}</span>
          <span className={styles.sumLabel}>{t('liveView.finished')}</span>
        </div>
        <div className={styles.sumCard}>
          <span className={styles.sumVal} style={{ color: avgScore != null ? (avgScore >= 70 ? '#6ee7b7' : avgScore >= 50 ? '#ffd43b' : '#ff6b6b') : undefined }}>
            {avgScore != null ? `${avgScore}%` : '—'}
          </span>
          <span className={styles.sumLabel}>{t('liveView.avgScore')}</span>
        </div>
        <div className={styles.sumCard}>
          <span className={styles.sumVal}>
            {(() => {
              const total = joined.reduce((s, [, st]) => s + questions.filter((_, qi) => st.answers[qi] !== undefined).length, 0)
              const max = joined.length * totalQuestions
              return max ? `${Math.round((total / max) * 100)}%` : '—'
            })()}
          </span>
          <span className={styles.sumLabel}>{t('liveView.answered')}</span>
        </div>
      </div>

      <div className={styles.body}>
        {/* Student grid */}
        <div className={styles.grid}>
          <h2 className={styles.sectionTitle}>{t('liveView.students')}</h2>
          {joined.length === 0 && !loadError && (
            <p className={styles.waiting}>{t('liveView.waiting')}</p>
          )}
          <div className={styles.studentGrid}>
            {joined.map(([sid, s]) => {
              const correct = questions.filter((_, qi) => s.answers[qi]?.is_correct === true).length
              const answered = questions.filter((_, qi) => s.answers[qi] !== undefined).length
              const pct = totalQuestions ? Math.round((correct / totalQuestions) * 100) : 0
              const submitted = s.answers[-2] !== undefined
              const done = submitted || (answered === totalQuestions && totalQuestions > 0)
              const block = blockedBy[sid]
              return (
                <div key={sid} className={`${styles.studentCard} ${done ? styles.studentDone : ''}`}>
                  <div className={styles.sTop}>
                    <span className={styles.sAvatar} style={{ background: s.color }}>{s.name?.[0]?.toUpperCase()}</span>
                    <div className={styles.sInfo}>
                      <span className={styles.sName}>{s.name}</span>
                      {submitted
                        ? <span className={styles.doneBadge}><Icon name="check" size={12} style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 3 }} /> Submitted</span>
                        : block
                          ? <span className={styles.blockedBadge}>🚫 Blocked</span>
                          : done && <span className={styles.doneBadge}><Icon name="check" size={12} style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 3 }} /> {t('liveView.done')}</span>}
                    </div>
                    {block && !submitted && (
                      <button className={styles.unblockBtn} onClick={() => unblockTest(block.id, currentUser.id)}>
                        Unblock
                      </button>
                    )}
                    <span className={styles.sPct} style={{ color: pct >= 70 ? '#6ee7b7' : pct >= 50 ? '#ffd43b' : '#ff6b6b' }}>
                      {totalQuestions ? `${pct}%` : '—'}
                    </span>
                  </div>
                  <div className={styles.qDots}>
                    {questions.map((q, qi) => {
                      const ans = s.answers[qi]
                      let cls = styles.dotGray
                      if (ans !== undefined) cls = ans.is_correct ? styles.dotGreen : styles.dotRed
                      return (
                        <span key={qi} className={`${styles.qDot} ${cls}`} title={`Q${qi + 1}: ${ans ? answerLabel(q, ans.answer) : '—'}`}>
                          {qi + 1}
                        </span>
                      )
                    })}
                  </div>
                  <div className={styles.sProgress}>
                    <div className={styles.sProgressBar}>
                      <div className={styles.sProgressFill} style={{ width: totalQuestions ? `${(answered / totalQuestions) * 100}%` : '0%' }} />
                    </div>
                    <span className={styles.sProgressLabel}>{answered}/{totalQuestions}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Live feed */}
        <div className={styles.feedCol}>
          <h2 className={styles.sectionTitle}>{t('liveView.liveFeed')}</h2>
          <div className={styles.feedList}>
            {feed.length === 0 && (
              <p className={styles.waiting}>{t('liveView.waitingFeed')}</p>
            )}
            {feed.map(ev => (
              <div key={ev.id} className={`${styles.feedItem} ${ev.is_correct ? styles.feedOk : styles.feedBad}`}>
                <span className={styles.feedAvatar} style={{ background: ev.color }}>{ev.studentName?.[0]?.toUpperCase()}</span>
                <div className={styles.feedBody}>
                  <span className={styles.feedName}>{ev.studentName}</span>
                  <span className={styles.feedQ}>Q{ev.qi + 1}</span>
                  <span className={styles.feedAns}>"{ev.answer}"</span>
                  <span className={styles.feedIcon}>{ev.is_correct ? '✅' : '❌'}</span>
                </div>
                <span className={styles.feedTime}>
                  {ev.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Per-question heatmap */}
      {joined.length > 0 && totalQuestions > 0 && (
        <div className={styles.heatmapSection}>
          <h2 className={styles.sectionTitle}>{t('liveView.heatmap')}</h2>
          <div className={styles.heatmap}>
            {questions.map((q, qi) => {
              const answeredStudents = joined.filter(([, s]) => s.answers[qi] !== undefined)
              const correctCount = answeredStudents.filter(([, s]) => s.answers[qi]?.is_correct).length
              const errorPct = answeredStudents.length ? Math.round(((answeredStudents.length - correctCount) / answeredStudents.length) * 100) : 0
              const barColor = errorPct >= 60 ? '#ff6b6b' : errorPct >= 35 ? '#ffd43b' : '#6ee7b7'
              return (
                <div key={qi} className={styles.heatRow}>
                  <span className={styles.heatNum}>Q{qi + 1}</span>
                  <div className={styles.heatTrack}>
                    <div className={styles.heatFill} style={{ width: `${100 - errorPct}%`, background: barColor }} />
                  </div>
                  <span className={styles.heatPct} style={{ color: barColor }}>
                    {answeredStudents.length ? `${100 - errorPct}% correct` : '—'}
                  </span>
                  <span className={styles.heatCount}>{answeredStudents.length}/{joined.length}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function buildLiveData(rows) {
  const data = {}
  rows.forEach(row => {
    if (!data[row.student_id]) {
      data[row.student_id] = { name: row.student_name, color: row.avatar_color, answers: {} }
    }
    data[row.student_id].answers[row.question_index] = {
      answer: row.answer,
      is_correct: row.is_correct,
      answered_at: row.answered_at,
    }
  })
  return data
}
