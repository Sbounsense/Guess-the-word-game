import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import styles from './ClassProgress.module.css'

const COLUMNS = [
  { key: 'name',     label: 'Student' },
  { key: 'groups',   label: 'Groups',        sortable: false },
  { key: 'sessions', label: 'Sessions' },
  { key: 'avgAcc',   label: 'Avg Accuracy' },
  { key: 'hwDone',   label: 'Homework Done' },
  { key: 'avgGrade', label: 'Avg Grade' },
  { key: 'totalXP',  label: 'Total XP' },
]

function resolveAssigned(item, groups) {
  const ids = new Set(item.assignedTo || item.assigned_to || [])
  ;(item.group_ids || item.groupIds || []).forEach(gid => {
    const g = groups.find(gr => gr.id === gid)
    if (g) (g.student_ids || []).forEach(sid => ids.add(sid))
  })
  return ids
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

export default function ClassProgress() {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const {
    getUsers, getSubmissions, getHomework, getProgress, getGroups, isHomeworkAssignedToStudent,
    getModules, getWeeklyTests, getMonthlyTests,
  } = useData()
  const { getUserStats } = useGamification()

  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState('name')
  const [sortDir, setSortDir] = useState('asc')

  const progress = getProgress()
  const submissions = getSubmissions()
  const groups = getGroups()
  const myHomework = getHomework().filter(h => h.createdBy === currentUser.id)
  const myModules = getModules().filter(m => m.createdBy === currentUser.id)
  const myTests = getWeeklyTests().filter(t => t.created_by === currentUser.id)
  const myMonthlyTests = getMonthlyTests().filter(t => t.created_by === currentUser.id)

  // Only students this teacher has actually assigned something to —
  // teachers don't manage groups/rosters directly, so scope is derived from assignments.
  const myStudentIds = new Set()
  ;[...myHomework, ...myModules, ...myTests, ...myMonthlyTests].forEach(item => {
    resolveAssigned(item, groups).forEach(sid => myStudentIds.add(sid))
  })

  const getStudentGroupNames = (studentId) =>
    groups.filter(g => (g.student_ids || []).includes(studentId)).map(g => g.name).join(', ')

  let rows = getUsers()
    .filter(u => u.role === 'student' && u.active !== false && myStudentIds.has(u.id))
    .map(s => {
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
      return {
        student: s,
        groupNames: getStudentGroupNames(s.id),
        sessions: sp.length,
        avgAcc,
        hwDone,
        hwTotal,
        avgGrade,
        totalXP: g.totalXP || 0,
      }
    })

  if (search.trim()) {
    const q = search.trim().toLowerCase()
    rows = rows.filter(r => r.student.name.toLowerCase().includes(q))
  }

  const sortVal = (r) => {
    if (sortKey === 'name') return r.student.name.toLowerCase()
    if (sortKey === 'avgAcc') return r.avgAcc ?? -1
    if (sortKey === 'avgGrade') return r.avgGrade ?? -1
    return r[sortKey] ?? 0
  }
  rows.sort((a, b) => {
    const av = sortVal(a), bv = sortVal(b)
    const cmp = av < bv ? -1 : av > bv ? 1 : 0
    return sortDir === 'asc' ? cmp : -cmp
  })

  const handleSort = (key) => {
    if (key === sortKey) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const handleExport = () => {
    const header = ['Student', 'Groups', 'Sessions', 'Avg Accuracy %', 'Homework Done', 'Homework Total', 'Avg Grade', 'Total XP']
    const dataRows = rows.map(r => [
      r.student.name, r.groupNames, r.sessions, r.avgAcc ?? '', r.hwDone, r.hwTotal, r.avgGrade ?? '', r.totalXP,
    ])
    downloadCSV('class-progress.csv', [header, ...dataRows])
  }

  return (
    <div className="page">
      <div className="flex-between" style={{ marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Class Progress</h1>
        {rows.length > 0 && (
          <button type="button" className={styles.exportBtn} onClick={handleExport}>Export CSV</button>
        )}
      </div>

      <input
        className={styles.searchInput}
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search students…"
        style={{ marginBottom: 16 }}
      />

      {myStudentIds.size === 0 ? (
        <div className="empty-state"><p>No students assigned to your modules, homework, or tests yet.</p></div>
      ) : rows.length === 0 ? (
        <div className="empty-state"><p>No students match your search.</p></div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {COLUMNS.map(col => (
                  <th
                    key={col.key}
                    onClick={col.sortable === false ? undefined : () => handleSort(col.key)}
                    style={col.sortable === false ? undefined : { cursor: 'pointer', userSelect: 'none' }}
                  >
                    {col.label}{col.sortable !== false && sortKey === col.key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.student.id} className={styles.clickableRow} onClick={() => navigate(`/teacher/students/${r.student.id}`)}>
                  <td>
                    <div className={styles.studentCell}>
                      <span className={styles.avatar} style={{ background: r.student.avatarColor }}>{r.student.name[0]}</span>
                      {r.student.name}
                    </div>
                  </td>
                  <td>
                    {r.groupNames
                      ? <span className={styles.groupTag}>{r.groupNames}</span>
                      : <span style={{ color: 'var(--outline)' }}>—</span>
                    }
                  </td>
                  <td>{r.sessions}</td>
                  <td>{r.avgAcc !== null ? `${r.avgAcc}%` : '—'}</td>
                  <td>{r.hwDone} / {r.hwTotal}</td>
                  <td>
                    {r.avgGrade !== null
                      ? <span className={styles.grade}>{r.avgGrade}/100</span>
                      : '—'
                    }
                  </td>
                  <td className={styles.xp}>{r.totalXP}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
