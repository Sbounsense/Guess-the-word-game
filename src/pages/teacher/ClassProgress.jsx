import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import Card from '../../components/ui/Card.jsx'
import styles from './ClassProgress.module.css'

export default function ClassProgress() {
  const { currentUser } = useAuth()
  const { getUsers, getSubmissions, getHomework, getProgress, getGroups, isHomeworkAssignedToStudent } = useData()
  const { getUserStats } = useGamification()

  const students = getUsers().filter(u => u.role === 'student' && u.active !== false)
  const progress = getProgress()
  const submissions = getSubmissions()
  const myHomework = getHomework().filter(h => h.createdBy === currentUser.id)
  const groups = getGroups()

  const getStudentGroupNames = (studentId) =>
    groups.filter(g => (g.student_ids || []).includes(studentId)).map(g => g.name).join(', ')

  return (
    <div className="page">
      <h1 className="page-title">Class Progress</h1>

      {students.length === 0 ? (
        <div className="empty-state"><p>No students yet.</p></div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Groups</th>
                <th>Sessions</th>
                <th>Avg Accuracy</th>
                <th>Homework Done</th>
                <th>Avg Grade</th>
                <th>Total XP</th>
              </tr>
            </thead>
            <tbody>
              {students.map(s => {
                const sp = progress.filter(p => p.userId === s.id)
                const avgAcc = sp.length
                  ? Math.round(sp.reduce((acc, p) => acc + (p.total > 0 ? (p.score / p.total) * 100 : 0), 0) / sp.length)
                  : null

                const assignedHw = myHomework.filter(hw => isHomeworkAssignedToStudent(hw, s.id))
                const studentSubs = submissions.filter(sub => sub.studentId === s.id && assignedHw.some(h => h.id === sub.homeworkId))
                const hwDone = studentSubs.length
                const hwTotal = assignedHw.length

                const gradedSubs = studentSubs.filter(sub => sub.grade !== null && sub.grade !== undefined)
                const avgGrade = gradedSubs.length
                  ? Math.round(gradedSubs.reduce((sum, sub) => sum + sub.grade, 0) / gradedSubs.length)
                  : null

                const g = getUserStats(s.id) || {}
                const groupNames = getStudentGroupNames(s.id)

                return (
                  <tr key={s.id}>
                    <td>
                      <div className={styles.studentCell}>
                        <span className={styles.avatar} style={{ background: s.avatarColor }}>{s.name[0]}</span>
                        {s.name}
                      </div>
                    </td>
                    <td>
                      {groupNames
                        ? <span className={styles.groupTag}>{groupNames}</span>
                        : <span style={{ color: 'var(--outline)' }}>—</span>
                      }
                    </td>
                    <td>{sp.length}</td>
                    <td>{avgAcc !== null ? `${avgAcc}%` : '—'}</td>
                    <td>{hwDone} / {hwTotal}</td>
                    <td>
                      {avgGrade !== null
                        ? <span className={styles.grade}>{avgGrade}/100</span>
                        : '—'
                      }
                    </td>
                    <td className={styles.xp}>{g.totalXP || 0}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
