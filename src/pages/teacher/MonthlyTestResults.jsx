import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import Card from '../../components/ui/Card.jsx'
import styles from './MonthlyTestResults.module.css'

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

function scoreColor(pct) {
  if (pct >= 80) return '#6ee7b7'
  if (pct >= 60) return '#ffd43b'
  if (pct >= 40) return '#ff8c42'
  return '#ff6b6b'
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

export default function MonthlyTestResults() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const { getMonthlyTests, getMonthlyTestResults, getUsers } = useData()

  const [expandedStudent, setExpandedStudent] = useState(null)

  const test       = getMonthlyTests().find(t => t.id === testId)
  const allResults = getMonthlyTestResults().filter(r => r.test_id === testId)
  const users      = getUsers()
  const sections   = test?.sections || []

  if (!test) return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Dashboard</button>
      <p style={{ color: 'var(--outline)', marginTop: 32 }}>Test not found.</p>
    </div>
  )

  const totalQs = sections.reduce((sum, s) => sum + (s.questions || []).length, 0)
  const avgScore = allResults.length
    ? Math.round(allResults.reduce((s, r) => s + (r.score || 0), 0) / allResults.length)
    : null

  const sectionStats = sections.map(section => {
    const qs = section.questions || []
    const sectionAvg = allResults.length
      ? Math.round(allResults.reduce((sum, r) => sum + (r.section_scores?.[section.id]?.score ?? 0), 0) / allResults.length)
      : null

    const qStats = qs.map((q, qi) => {
      if (!allResults.length) return { errorRate: 0, topWrong: [] }
      let wrong = 0
      const wrongMap = {}
      allResults.forEach(r => {
        const ans = r.answers?.[section.id]?.[qi]
        if (!isCorrect(q, ans)) {
          wrong++
          const label = answerDisplay(q, ans)
          wrongMap[label] = (wrongMap[label] || 0) + 1
        }
      })
      const errorRate = Math.round((wrong / allResults.length) * 100)
      const topWrong = Object.entries(wrongMap).sort((a, b) => b[1] - a[1]).slice(0, 3)
      return { errorRate, topWrong }
    })

    return { section, sectionAvg, qStats }
  })

  const sortedResults = [...allResults].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  const fmtTime = s => {
    if (!s) return '—'
    const m = Math.floor(s / 60), sec = s % 60
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`
  }

  const handleExport = () => {
    const qCols = sections.flatMap(section => (section.questions || []).map((_, qi) => `${section.title || 'Section'} Q${qi + 1}`))
    const header = ['Student', 'Score %', 'Time', ...sections.map(s => `${s.title || 'Section'} %`), ...qCols]
    const rows = sortedResults.map(res => {
      const student = users.find(u => u.id === res.student_id)
      const sectionPcts = sections.map(s => res.section_scores?.[s.id]?.score ?? '')
      const answers = sections.flatMap(section => (section.questions || []).map((q, qi) => answerDisplay(q, res.answers?.[section.id]?.[qi])))
      return [student?.name || 'Unknown', res.score ?? 0, fmtTime(res.time_taken), ...sectionPcts, ...answers]
    })
    downloadCSV(`${test.title.replace(/[^a-z0-9]+/gi, '-')}-results.csv`, [header, ...rows])
  }

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Dashboard</button>
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <h1 className="page-title">{test.title}</h1>
        {allResults.length > 0 && (
          <button type="button" className={styles.back} style={{ border: '1px solid var(--outline-var)', borderRadius: 8, padding: '6px 14px' }} onClick={handleExport}>Export CSV</button>
        )}
      </div>

      <div className={styles.summary}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{allResults.length}</div>
          <div className={styles.summaryLabel}>Submitted</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal} style={{ color: avgScore != null ? scoreColor(avgScore) : undefined }}>
            {avgScore != null ? `${avgScore}%` : '—'}
          </div>
          <div className={styles.summaryLabel}>Avg. Score</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{sections.length}</div>
          <div className={styles.summaryLabel}>Sections</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryVal}>{totalQs}</div>
          <div className={styles.summaryLabel}>Questions</div>
        </div>
      </div>

      {allResults.length === 0 && (
        <div className="empty-state" style={{ marginTop: 32 }}>
          <p>No students have submitted this test yet.</p>
        </div>
      )}

      {allResults.length > 0 && (
        <>
          {/* Section performance overview */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Section Performance</h2>
            <div className={styles.sectionPerfGrid}>
              {sectionStats.map(({ section, sectionAvg }) => (
                <div key={section.id} className={styles.sectionPerfCard}>
                  <div className={styles.sectionPerfName}>{section.title || 'Section'}</div>
                  <div className={styles.sectionPerfBar}>
                    <div className={styles.sectionPerfFill} style={{
                      width: `${sectionAvg ?? 0}%`,
                      background: sectionAvg != null ? scoreColor(sectionAvg) : 'var(--outline-var)',
                    }} />
                  </div>
                  <div className={styles.sectionPerfMeta}>
                    <span className={styles.sectionPerfScore} style={{ color: sectionAvg != null ? scoreColor(sectionAvg) : undefined }}>
                      {sectionAvg != null ? `${sectionAvg}%` : '—'} avg
                    </span>
                    <span className={styles.sectionPerfQs}>{(section.questions||[]).length} questions</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Per-section question analysis */}
          {sectionStats.map(({ section, qStats }) => (
            <section key={section.id} className={styles.section}>
              <h2 className={styles.sectionTitle}>{section.title || 'Section'} — Question Analysis</h2>
              <p className={styles.sectionSub}>Error rate = % of students who got the question wrong</p>
              <div className={styles.qList}>
                {(section.questions || []).map((q, qi) => {
                  const { errorRate, topWrong } = qStats[qi] || {}
                  const barColor = (errorRate||0) >= 60 ? '#ff6b6b' : (errorRate||0) >= 35 ? '#ffd43b' : '#6ee7b7'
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
                          <div className={styles.errorBarFill} style={{ width: `${errorRate??0}%`, background: barColor }} />
                        </div>
                        <span className={styles.errorPct} style={{ color: barColor }}>{errorRate??0}% error rate</span>
                      </div>
                      {topWrong?.length > 0 && (
                        <div className={styles.wrongAnswers}>
                          <span className={styles.wrongLabel}>Common wrong answers:</span>
                          {topWrong.map(([ans, count]) => (
                            <span key={ans} className={styles.wrongChip}>"{ans}" ×{count}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}

          {/* Student rankings */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Student Results</h2>
            <div className={styles.studentList}>
              {sortedResults.map((res, rank) => {
                const student    = users.find(u => u.id === res.student_id)
                const name       = student?.name || 'Unknown'
                const color      = student?.avatarColor || '#888'
                const pct        = res.score ?? 0
                const isExpanded = expandedStudent === res.student_id

                return (
                  <Card key={res.id || res.student_id} className={styles.studentCard}>
                    <button className={styles.studentRow} onClick={() => setExpandedStudent(isExpanded ? null : res.student_id)}>
                      <span className={styles.rank}>#{rank + 1}</span>
                      <span className={styles.avatar} style={{ background: color }}>{name[0]?.toUpperCase()}</span>
                      <div className={styles.studentMeta}>
                        <span className={styles.studentName}>{name}</span>
                        <div className={styles.sectionChips}>
                          {sections.map(section => {
                            const ss   = res.section_scores?.[section.id]
                            const sPct = ss?.score
                            return (
                              <span key={section.id} className={styles.sectionChip} style={{ color: sPct != null ? scoreColor(sPct) : undefined }}>
                                {section.title || 'S'}: {sPct != null ? `${sPct}%` : '—'}
                              </span>
                            )
                          })}
                        </div>
                      </div>
                      <div className={styles.scoreBar}>
                        <div className={styles.scoreTrack}>
                          <div className={styles.scoreFill} style={{ width: `${pct}%`, background: scoreColor(pct) }} />
                        </div>
                      </div>
                      <span className={styles.scorePct} style={{ color: scoreColor(pct) }}>{pct}%</span>
                      <span className={styles.timeTaken}>{fmtTime(res.time_taken)}</span>
                      <span className={styles.chevron}>{isExpanded ? '▲' : '▼'}</span>
                    </button>

                    {isExpanded && (
                      <div className={styles.breakdown}>
                        {sections.map(section => (
                          <div key={section.id} className={styles.bSection}>
                            <div className={styles.bSectionTitle}>{section.title || 'Section'}</div>
                            {(section.questions || []).map((q, qi) => {
                              const ans = res.answers?.[section.id]?.[qi]
                              const ok  = isCorrect(q, ans)
                              return (
                                <div key={qi} className={`${styles.bRow} ${ok ? styles.bOk : styles.bBad}`}>
                                  <span className={styles.bIcon}>{ok ? '✅' : '❌'}</span>
                                  <div className={styles.bContent}>
                                    <div className={styles.bQ}><strong>Q{qi + 1}:</strong> {q.text}</div>
                                    <div className={styles.bA}>
                                      <span className={styles.bLabel}>Answered:</span>
                                      <span className={ok ? styles.bCorrectAns : styles.bWrongAns}>{answerDisplay(q, ans)}</span>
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
                        ))}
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
