import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { BADGE_DEFS } from '../../data/badges.js'
import Card from '../../components/ui/Card.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './StudentDetail.module.css'

function resolveAssigned(item, groups) {
  const ids = new Set(item.assignedTo || item.assigned_to || [])
  ;(item.group_ids || item.groupIds || []).forEach(gid => {
    const g = groups.find(gr => gr.id === gid)
    if (g) (g.student_ids || []).forEach(sid => ids.add(sid))
  })
  return ids
}

const fmtTime = (s) => {
  if (!s) return '—'
  const m = Math.floor(s / 60), sec = s % 60
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`
}

const scoreColor = (pct) => {
  if (pct >= 80) return '#6ee7b7'
  if (pct >= 60) return '#ffd43b'
  if (pct >= 40) return '#ff8c42'
  return '#ff6b6b'
}

export default function StudentDetail() {
  const { studentId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const {
    getUsers, getGroups, getHomework, getSubmissions, isHomeworkAssignedToStudent,
    getModules, getWeeklyTests, getWeeklyTestResults, getMonthlyTests, getMonthlyTestResults,
    getProgress, getDecks,
  } = useData()
  const { getUserStats } = useGamification()

  const groups = getGroups()
  const myHomework = getHomework().filter(h => h.createdBy === currentUser.id)
  const myModules = getModules().filter(m => m.createdBy === currentUser.id)
  const myTests = getWeeklyTests().filter(t => t.created_by === currentUser.id)
  const myMonthlyTests = getMonthlyTests().filter(t => t.created_by === currentUser.id)

  // A teacher may only view students they've actually assigned something to.
  const myStudentIds = new Set()
  ;[...myHomework, ...myModules, ...myTests, ...myMonthlyTests].forEach(item => {
    resolveAssigned(item, groups).forEach(sid => myStudentIds.add(sid))
  })

  const student = getUsers().find(u => u.id === studentId && u.role === 'student')

  if (!student || !myStudentIds.has(studentId)) {
    return (
      <div className="page">
        <button className={styles.back} onClick={() => navigate('/teacher/progress')}>← Class Progress</button>
        <p style={{ color: 'var(--outline)', marginTop: 32 }}>Student not found.</p>
      </div>
    )
  }

  const studentGroups = groups.filter(g => (g.student_ids || []).includes(studentId))
  const stats = getUserStats(studentId) || {}
  const earnedBadges = (stats.badges || []).map(id => BADGE_DEFS.find(b => b.id === id)).filter(Boolean)

  const assignedHomework = myHomework.filter(hw => isHomeworkAssignedToStudent(hw, studentId))
  const submissions = getSubmissions()
  const homeworkRows = assignedHomework.map(hw => ({
    hw,
    sub: submissions.find(s => s.homeworkId === hw.id && s.studentId === studentId) || null,
  }))

  const assignedTests = myTests.filter(t => resolveAssigned(t, groups).has(studentId))
  const testRows = assignedTests.map(t => ({
    test: t,
    result: getWeeklyTestResults().find(r => r.test_id === t.id && r.student_id === studentId) || null,
  }))

  const assignedMonthly = myMonthlyTests.filter(t => resolveAssigned(t, groups).has(studentId))
  const monthlyRows = assignedMonthly.map(t => ({
    test: t,
    result: getMonthlyTestResults().find(r => r.test_id === t.id && r.student_id === studentId) || null,
  }))

  const decks = getDecks()
  const studentProgress = getProgress()
    .filter(p => p.userId === studentId)
    .sort((a, b) => (b.sessionDate || '').localeCompare(a.sessionDate || ''))
  const avgAcc = studentProgress.length
    ? Math.round(studentProgress.reduce((acc, p) => acc + (p.total > 0 ? (p.score / p.total) * 100 : 0), 0) / studentProgress.length)
    : null

  return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher/progress')}>← Class Progress</button>

      <Card className={styles.header}>
        <span className={styles.avatarLg} style={{ background: student.avatarColor }}>{student.name[0]}</span>
        <div>
          <h1 className={styles.name}>{student.name}</h1>
          <div className={styles.groupTags}>
            {studentGroups.length > 0
              ? studentGroups.map(g => <span key={g.id} className={styles.groupTag}>{g.name}</span>)
              : <span style={{ color: 'var(--outline)', fontSize: '0.85rem' }}>No group</span>
            }
          </div>
        </div>
        <div className={styles.headerStats}>
          <div className={styles.headerStat}>
            <span className={styles.headerStatNum}>{stats.totalXP || 0}</span>
            <span className={styles.headerStatLbl}>Total XP</span>
          </div>
          <div className={styles.headerStat}>
            <span className={styles.headerStatNum}>{stats.currentStreak || 0}</span>
            <span className={styles.headerStatLbl}>Streak</span>
          </div>
          <div className={styles.headerStat}>
            <span className={styles.headerStatNum}>{avgAcc !== null ? `${avgAcc}%` : '—'}</span>
            <span className={styles.headerStatLbl}>Avg Accuracy</span>
          </div>
        </div>
      </Card>

      {earnedBadges.length > 0 && (
        <div className={styles.badgeRow}>
          {earnedBadges.map(b => (
            <span key={b.id} className={styles.badgeChip} title={b.description}>
              <Icon name={b.icon} size={14} /> {b.name}
            </span>
          ))}
        </div>
      )}

      {/* Homework */}
      <section className={styles.section}>
        <h2 className="section-title">Homework</h2>
        {homeworkRows.length === 0 ? (
          <div className="empty-state"><p>No homework assigned by you yet.</p></div>
        ) : (
          <div className={styles.list}>
            {homeworkRows.map(({ hw, sub }) => (
              <Card key={hw.id} className={styles.row} onClick={() => navigate(`/teacher/homework/${hw.id}/grade`)}>
                <span className={styles.rowTitle}>{hw.title}</span>
                <span className={styles.rowMeta}>{hw.dueDate || 'No deadline'}</span>
                {sub ? (
                  sub.grade !== null && sub.grade !== undefined
                    ? <span className={styles.gradeChip}>{sub.grade}/100</span>
                    : <span className={styles.pendingChip}>Submitted — needs grading</span>
                ) : (
                  <span className={styles.missingChip}>Not submitted</span>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Weekly tests */}
      <section className={styles.section}>
        <h2 className="section-title">Weekly Tests</h2>
        {testRows.length === 0 ? (
          <div className="empty-state"><p>No weekly tests assigned by you yet.</p></div>
        ) : (
          <div className={styles.list}>
            {testRows.map(({ test, result }) => (
              <Card key={test.id} className={styles.row} onClick={() => navigate(`/teacher/tests/${test.id}/results`)}>
                <span className={styles.rowTitle}>{test.title}</span>
                <span className={styles.rowMeta}>{fmtTime(result?.time_taken)}</span>
                {result
                  ? <span className={styles.gradeChip} style={{ color: scoreColor(result.score ?? 0) }}>{result.score ?? 0}%</span>
                  : <span className={styles.missingChip}>Not taken</span>
                }
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Monthly tests */}
      <section className={styles.section}>
        <h2 className="section-title">Monthly Tests</h2>
        {monthlyRows.length === 0 ? (
          <div className="empty-state"><p>No monthly tests assigned by you yet.</p></div>
        ) : (
          <div className={styles.list}>
            {monthlyRows.map(({ test, result }) => (
              <Card key={test.id} className={styles.row} onClick={() => navigate(`/teacher/monthly/${test.id}/results`)}>
                <span className={styles.rowTitle}>{test.title}</span>
                <span className={styles.rowMeta}>{fmtTime(result?.time_taken)}</span>
                {result
                  ? <span className={styles.gradeChip} style={{ color: scoreColor(result.score ?? 0) }}>{result.score ?? 0}%</span>
                  : <span className={styles.missingChip}>Not taken</span>
                }
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Flashcard practice */}
      <section className={styles.section}>
        <h2 className="section-title">Flashcard Practice</h2>
        {studentProgress.length === 0 ? (
          <div className="empty-state"><p>No flashcard sessions yet.</p></div>
        ) : (
          <div className={styles.list}>
            {studentProgress.slice(0, 15).map(p => {
              const deck = decks.find(d => d.id === p.deckId)
              const pct = p.total > 0 ? Math.round((p.score / p.total) * 100) : 0
              return (
                <Card key={p.id} className={styles.row}>
                  <span className={styles.rowTitle}>{deck?.title || 'Deck'}</span>
                  <span className={styles.rowMeta}>{p.sessionDate}</span>
                  <span className={styles.gradeChip} style={{ color: scoreColor(pct) }}>{p.score}/{p.total} ({pct}%)</span>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
