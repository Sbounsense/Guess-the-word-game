import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Card from '../../components/ui/Card.jsx'
import styles from './WeeklyTestResults.module.css'

function isCorrect(q, answer) {
  if (q.type === 'multiple_choice') return Number(answer) === q.correct
  if (q.type === 'gap_fill') return answer?.trim().toLowerCase() === (q.answer || '').trim().toLowerCase()
  if (q.type === 'true_false') return String(answer) === String(q.correct)
  return false
}

function correctDisplay(q) {
  if (q.type === 'multiple_choice') return q.options?.[q.correct] ?? '—'
  if (q.type === 'gap_fill') return q.answer || '—'
  return q.correct === true || q.correct === 'true' ? 'True' : 'False'
}

function answerDisplay(q, answer) {
  if (answer === undefined || answer === null || answer === '') return '—'
  if (q.type === 'multiple_choice') return q.options?.[Number(answer)] ?? `Option ${answer}`
  return String(answer)
}

function downloadCSV(filename, rows) {
  const csv = rows.map(r => r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function WeeklyTestResults() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { getWeeklyTests, getWeeklyTestResults, getUsers } = useData()
  const { t } = useLanguage()

  const [expandedStudent, setExpandedStudent] = useState(null)

  const test = getWeeklyTests().find(t => t.id === testId)
  const allResults = getWeeklyTestResults().filter(r => r.test_id === testId)
  const users = getUsers()

  if (!test) return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Dashboard</button>
      <p style={{ color: 'var(--outline)', marginTop: 32 }}>Test not found.</p>
    </div>
  )

  const questions = test.questions || []
  const totalStudents = allResults.length

  const avgScore = totalStudents
    ? Math.round(allResults.reduce((s, r) => s + (r.score ?? 0), 0) / totalStudents)
    : null

  // Per-question stats: error rate + common wrong answers
  const qStats = questions.map((q, qi) => {
    let wrong = 0
    const wrongAnswers = {}
    allResults.forEach(r => {
      const ans = r.answers?.[qi]
      if (!isCorrect(q, ans)) {
        wrong++
        const label = answerDisplay(q, ans)
        wrongAnswers[label] = (wrongAnswers[label] || 0) + 1
      }
    })
    const errorRate = totalStudents ? Math.round((wrong / totalStudents) * 100) : 0
    const topWrong = Object.entries(wrongAnswers)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
    return { wrong, errorRate, topWrong }
  })

  const sortedResults = [...allResults].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  const scoreColor = (pct) => {
    if (pct >= 80) return '#6ee7b7'
    if (pct >= 60) return '#ffd43b'
    if (pct >= 40) return '#ff8c42'
    return '#ff6b6b'
  }

  const fmtTime = (s) => {
    if (!s) return '—'
    const m = Math.floor(s / 60), sec = s % 60
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`
  }

  const handleExport = () => {
    const header = ['Student', 'Score %', 'Correct', 'Total', 'Time', ...questions.map((_, qi) => `Q${qi + 1}`)]
    const rows = sortedResults.map(res => {
      const student = users.find(u => u.id === res.student_id)
      const correct = questions.reduce((s, q, qi) => isCorrect(q, res.answers?.[qi]) ? s + 1 : s, 0)
      return [
        student?.name || 'Unknown', res.score ?? 0, correct, questions.length, fmtTime(res.time_taken),
        ...questions.map((q, qi) => answerDisplay(q, res.answers?.[qi])),
      ]
    })
    downloadCSV(`${test.title.replace(/[^a-z0-9]+/gi, '-')}-results.csv`, [header, ...rows])
  }

  return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Dashboard</button>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <h1 className="page-title">{test.title}</h1>
        {totalStudents > 0 && (
          <button type="button" className={styles.back} style={{ border: '1px solid var(--outline-var)', borderRadius: 8, padding: '6px 14px' }} onClick={handleExport}>Export CSV</button>
        )}
      </div>

      {/* ── Summary ── */}
      <div className={styles.summary}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{totalStudents}</div>
          <div className={styles.summaryLabel}>Submitted</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal} style={{ color: avgScore != null ? scoreColor(avgScore) : undefined }}>
            {avgScore != null ? `${avgScore}%` : '—'}
          </div>
          <div className={styles.summaryLabel}>Avg. Score</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{questions.length}</div>
          <div className={styles.summaryLabel}>Questions</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{Math.round((test.time_limit || 600) / 60)} min</div>
          <div className={styles.summaryLabel}>Time Limit</div>
        </div>
      </div>

      {totalStudents === 0 && (
        <div className="empty-state" style={{ marginTop: 32 }}>
          <p>No students have submitted this test yet.</p>
        </div>
      )}

      {totalStudents > 0 && (
        <>
          {/* ── Per-question breakdown ── */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Question-by-Question Analysis</h2>
            <p className={styles.sectionSub}>Error rate = % of students who got the question wrong</p>
            <div className={styles.qList}>
              {questions.map((q, qi) => {
                const { errorRate, topWrong } = qStats[qi]
                const barColor = errorRate >= 60 ? '#ff6b6b' : errorRate >= 35 ? '#ffd43b' : '#6ee7b7'
                return (
                  <div key={qi} className={styles.qRow}>
                    <div className={styles.qHead}>
                      <span className={styles.qNum}>Q{qi + 1}</span>
                      <span className={styles.qType}>{q.type.replace('_', ' ')}</span>
                      <span className={styles.qText}>{q.text}</span>
                    </div>
                    <div className={styles.qAnswer}>
                      Correct answer: <strong>{correctDisplay(q)}</strong>
                    </div>
                    <div className={styles.errorBar}>
                      <div className={styles.errorBarTrack}>
                        <div
                          className={styles.errorBarFill}
                          style={{ width: `${errorRate}%`, background: barColor }}
                        />
                      </div>
                      <span className={styles.errorPct} style={{ color: barColor }}>
                        {errorRate}% error rate
                      </span>
                    </div>
                    {topWrong.length > 0 && (
                      <div className={styles.wrongAnswers}>
                        <span className={styles.wrongLabel}>Common wrong answers:</span>
                        {topWrong.map(([ans, count]) => (
                          <span key={ans} className={styles.wrongChip}>
                            "{ans}" ×{count}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {/* ── Student results ── */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Student Results</h2>
            <div className={styles.studentList}>
              {sortedResults.map((res, rank) => {
                const student = users.find(u => u.id === res.student_id)
                const name = student?.name || 'Unknown'
                const color = student?.avatarColor || '#888'
                const pct = res.score ?? 0
                const correct = questions.reduce((s, q, qi) => isCorrect(q, res.answers?.[qi]) ? s + 1 : s, 0)
                const isExpanded = expandedStudent === res.student_id

                return (
                  <Card key={res.student_id} className={styles.studentCard}>
                    <button
                      className={styles.studentRow}
                      onClick={() => setExpandedStudent(isExpanded ? null : res.student_id)}
                    >
                      <span className={styles.rank}>#{rank + 1}</span>
                      <span className={styles.avatar} style={{ background: color }}>{name[0]?.toUpperCase()}</span>
                      <span className={styles.studentName}>{name}</span>
                      <div className={styles.scoreBar}>
                        <div className={styles.scoreTrack}>
                          <div
                            className={styles.scoreFill}
                            style={{ width: `${pct}%`, background: scoreColor(pct) }}
                          />
                        </div>
                      </div>
                      <span className={styles.scorePct} style={{ color: scoreColor(pct) }}>{pct}%</span>
                      <span className={styles.correct}>{correct}/{questions.length}</span>
                      <span className={styles.timeTaken}>{fmtTime(res.time_taken)}</span>
                      <span className={styles.chevron}>{isExpanded ? '▲' : '▼'}</span>
                    </button>

                    {isExpanded && (
                      <div className={styles.breakdown}>
                        {questions.map((q, qi) => {
                          const ans = res.answers?.[qi]
                          const ok = isCorrect(q, ans)
                          return (
                            <div key={qi} className={`${styles.bRow} ${ok ? styles.bOk : styles.bBad}`}>
                              <span className={styles.bIcon}>{ok ? '✅' : '❌'}</span>
                              <div className={styles.bContent}>
                                <div className={styles.bQ}><strong>Q{qi + 1}:</strong> {q.text}</div>
                                <div className={styles.bA}>
                                  <span className={styles.bLabel}>Student answered:</span>
                                  <span className={ok ? styles.bCorrectAns : styles.bWrongAns}>
                                    {answerDisplay(q, ans)}
                                  </span>
                                  {!ok && (
                                    <>
                                      <span className={styles.bLabel} style={{ marginLeft: 12 }}>Correct:</span>
                                      <span className={styles.bCorrectAns}>{correctDisplay(q)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
