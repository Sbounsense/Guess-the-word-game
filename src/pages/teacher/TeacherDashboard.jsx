import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { genId } from '../../utils/id.js'
import Card from '../../components/ui/Card.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './TeacherDashboard.module.css'

export default function TeacherDashboard() {
  const { currentUser } = useAuth()
  const { getModules, getDecks, getHomework, getLessons, getSubmissions, getGroups,
          resolveAssignedStudents, getWeeklyTests, getWeeklyTestResults, deleteWeeklyTest,
          getMonthlyTests, getMonthlyTestResults, deleteMonthlyTest,
          getUsers, getTestBlocks, unblockTest,
          saveDeck, saveModule, saveLesson, saveHomework, saveWeeklyTest, saveMonthlyTest } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [showClosed, setShowClosed] = useState(false)
  const q = search.trim().toLowerCase()
  const matches = (title) => !q || (title || '').toLowerCase().includes(q)

  const myModules  = getModules().filter(m => m.createdBy === currentUser.id && matches(m.title))
  const myDecks    = getDecks().filter(d => d.createdBy === currentUser.id && matches(d.title))
  const today = new Date().toISOString().slice(0, 10)
  const myHomework = getHomework()
    .filter(h => h.createdBy === currentUser.id && matches(h.title))
    .filter(h => showClosed || !h.dueDate || h.dueDate >= today)
  const myTests          = getWeeklyTests()
    .filter(t => t.created_by === currentUser.id && matches(t.title))
    .filter(t => showClosed || t.status === 'open')
  const allTestResults   = getWeeklyTestResults()
  const myMonthlyTests   = getMonthlyTests()
    .filter(t => t.created_by === currentUser.id && matches(t.title))
    .filter(t => showClosed || t.status === 'open')
  const allMonthlyResults = getMonthlyTestResults()
  const allSubs    = getSubmissions()
  const groups     = getGroups()

  const withCopySuffix = (title) => `${title || 'Untitled'} (copy)`

  const duplicateDeck = async (deck) => {
    const id = genId('deck')
    await saveDeck({ ...deck, id, createdAt: undefined, title: withCopySuffix(deck.title), createdBy: currentUser.id })
    navigate(`/teacher/decks/${id}/edit`)
  }

  const duplicateModule = async (mod) => {
    const id = genId('mod')
    const modLessons = getLessons().filter(l => (mod.lessonIds || []).includes(l.id)).sort((a, b) => a.order - b.order)
    const newLessonIds = []
    for (const l of modLessons) {
      const lid = genId('les')
      await saveLesson({ ...l, id: lid, moduleId: id, order: l.order })
      newLessonIds.push(lid)
    }
    await saveModule({ ...mod, id, createdAt: undefined, title: withCopySuffix(mod.title), createdBy: currentUser.id, lessonIds: newLessonIds, assignedTo: [], group_ids: [] })
    navigate(`/teacher/modules/${id}`)
  }

  const duplicateHomework = async (hw) => {
    const id = genId('hw')
    await saveHomework({ ...hw, id, createdAt: undefined, title: withCopySuffix(hw.title), createdBy: currentUser.id, assignedTo: [], group_ids: [] })
    navigate(`/teacher/homework/${id}/edit`)
  }

  const duplicateWeeklyTest = async (test) => {
    const id = genId('wt')
    await saveWeeklyTest({ ...test, id, created_at: undefined, title: withCopySuffix(test.title), created_by: currentUser.id, assigned_to: [], group_ids: [], status: 'closed' })
    navigate(`/teacher/tests/${id}/edit`)
  }

  const duplicateMonthlyTest = async (test) => {
    const id = genId('mt')
    await saveMonthlyTest({ ...test, id, created_at: undefined, title: withCopySuffix(test.title), created_by: currentUser.id, assigned_to: [], group_ids: [], status: 'closed' })
    navigate(`/teacher/monthly/${id}/edit`)
  }

  const pendingGrading = myHomework.reduce((count, hw) => {
    const subs = allSubs.filter(s => s.homeworkId === hw.id && (s.grade === null || s.grade === undefined))
    return count + subs.length
  }, 0)

  const taskTypeIcon = { text: 'pencil', photo: '📸', voice: '🎙️', flashcard: '🃏', quiz: 'quiz' }

  // Students blocked mid-test (anti-cheat) — only for this teacher's tests
  const myTestIds = new Set([...myTests.map(t => t.id), ...myMonthlyTests.map(t => t.id)])
  const activeBlocks = getTestBlocks().filter(b => b.blocked && myTestIds.has(b.test_id))
  const blockedTestTitle = (b) => {
    const list = b.test_type === 'weekly' ? myTests : myMonthlyTests
    return list.find(t => t.id === b.test_id)?.title || 'Test'
  }
  const studentName = (id) => getUsers().find(u => u.id === id)?.name || 'Student'

  return (
    <div className="page" style={{ maxWidth: 1320 }}>
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>{t('teacher.dashboard')}</h1>
        <Button variant="secondary" size="sm" onClick={() => navigate('/teacher/progress')}>{t('teacher.classProgress')}</Button>
      </div>

      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search your modules, decks, tests, homework…"
        />
        <label className={styles.showClosedChk}>
          <input type="checkbox" checked={showClosed} onChange={e => setShowClosed(e.target.checked)} />
          Show closed tests &amp; past homework
        </label>
      </div>

      <div className={styles.layout}>

        {/* ── Main column ── */}
        <div className={styles.main}>

          {/* Blocked test alerts (anti-cheat) */}
          {activeBlocks.length > 0 && (
            <div className={styles.blockAlert}>
              <div className={styles.blockAlertHead}>
                <span className={styles.alertIcon}>🚫</span>
                <strong>
                  {activeBlocks.length} student{activeBlocks.length !== 1 ? 's' : ''} blocked for leaving a test
                </strong>
              </div>
              {activeBlocks.map(b => (
                <div key={b.id} className={styles.blockRow}>
                  <div className={styles.blockInfo}>
                    <span className={styles.blockStudent}>{studentName(b.student_id)}</span>
                    <span className={styles.blockMeta}>
                      {b.test_type === 'weekly' ? '📋' : '📆'} {blockedTestTitle(b)}
                      {' · left at '}{new Date(b.left_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <button className={styles.unblockBtn} onClick={() => unblockTest(b.id, currentUser.id)}>
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Pending grading alert — mobile fallback */}
          {pendingGrading > 0 && (
            <div className={styles.gradingAlert} style={{ marginBottom: 24 }}>
              <span className={styles.alertIcon}>📝</span>
              <div className={styles.alertText}>
                <strong>{t('teacher.pendingGrading', { n: pendingGrading, s: pendingGrading !== 1 ? 's' : '' })}</strong>
              </div>
            </div>
          )}

          {/* Modules */}
          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>{t('teacher.modules')}</h2>
              <Button variant="primary" size="sm" onClick={() => navigate('/teacher/modules/new')}>{t('teacher.newModule')}</Button>
            </div>
            {myModules.length === 0 ? (
              <div className="empty-state"><p>{t('teacher.createFirstModule')}</p></div>
            ) : (
              <div className="grid-2">
                {myModules.map(m => {
                  const lessons = getLessons().filter(l => (m.lessonIds || []).includes(l.id))
                  return (
                    <Card key={m.id} onClick={() => navigate(`/teacher/modules/${m.id}`)} className={styles.itemCard}>
                      <div className={styles.itemTitle}>{m.title}</div>
                      <div className={styles.itemMeta}>
                        {t('teacher.lessonStudents', { l: lessons.length, s: m.assignedTo?.length || 0 })}
                        <button type="button" className={styles.dupLink} onClick={(e) => { e.stopPropagation(); duplicateModule(m) }}>Duplicate</button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>

          {/* Flashcard Decks */}
          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>{t('teacher.flashcardDecks')}</h2>
              <Button variant="primary" size="sm" onClick={() => navigate('/teacher/decks/new')}>{t('teacher.newDeck')}</Button>
            </div>
            {myDecks.length === 0 ? (
              <div className="empty-state"><p>{t('teacher.noDecks')}</p></div>
            ) : (
              <div className="grid-2">
                {myDecks.map(d => (
                  <Card key={d.id} onClick={() => navigate(`/teacher/decks/${d.id}/edit`)} className={styles.itemCard}>
                    <div className={styles.itemTitle}>{d.title}</div>
                    <div className={styles.itemMeta}>
                      {t('teacher.cardsCount', { n: (d.cards || []).length })}
                      <button type="button" className={styles.dupLink} onClick={(e) => { e.stopPropagation(); duplicateDeck(d) }}>Duplicate</button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Weekly Tests */}
          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>{t('teacher.weeklyTests')}</h2>
              <Button variant="primary" size="sm" onClick={() => navigate('/teacher/tests/new')}>{t('teacher.newTest')}</Button>
            </div>
            {myTests.length === 0 ? (
              <div className="empty-state"><p>{t('teacher.noTests')}</p></div>
            ) : (
              <div className="grid-2">
                {myTests.map(test => {
                  const results = allTestResults.filter(r => r.test_id === test.id)
                  const isOpen  = test.status === 'open'
                  return (
                    <Card key={test.id} className={styles.itemCard}>
                      <div className={styles.hwCardHeader}>
                        <span className={styles.taskIcon}>📋</span>
                        <div className={styles.hwInfo}>
                          <div className={styles.itemTitle}>{test.title}</div>
                          <div className={styles.itemMeta}>
                            {t('teacher.testMeta', { q: (test.questions || []).length, m: Math.round((test.time_limit || 600) / 60), r: results.length })}
                          </div>
                        </div>
                      </div>
                      <div className={styles.hwFooter}>
                        <span className={styles.ungradedBadge} style={isOpen
                          ? { background:'rgba(78,218,120,0.12)', color:'#4eda78' }
                          : { background:'rgba(200,60,60,0.12)', color:'var(--error,#f55)' }
                        }>
                          {isOpen ? t('teacher.open') : t('teacher.closed')}
                        </span>
                        <div className={styles.hwActions}>
                          {isOpen && (
                            <button className={styles.liveBtn} onClick={() => navigate(`/teacher/tests/${test.id}/live`)}>
                              <span className={styles.liveDot} />Live
                            </button>
                          )}
                          <button className={styles.resultsBtn} onClick={() => navigate(`/teacher/tests/${test.id}/results`)}>{t('teacher.resultsBtn')}</button>
                          <button className={styles.editHwBtn} onClick={() => navigate(`/teacher/tests/${test.id}/edit`)}>{t('teacher.edit')}</button>
                          <button className={styles.editHwBtn} onClick={() => duplicateWeeklyTest(test)}>Duplicate</button>
                          <button className={styles.gradeBtn} onClick={async () => { if (window.confirm(t('teacher.deleteTestConfirm'))) await deleteWeeklyTest(test.id) }}>{t('teacher.delete')}</button>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>

          {/* Monthly Tests */}
          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>Monthly Tests</h2>
              <Button variant="primary" size="sm" onClick={() => navigate('/teacher/monthly/new')}>New Monthly Test</Button>
            </div>
            {myMonthlyTests.length === 0 ? (
              <div className="empty-state"><p>No monthly tests yet. Monthly tests have multiple sections and more questions.</p></div>
            ) : (
              <div className="grid-2">
                {myMonthlyTests.map(test => {
                  const results  = allMonthlyResults.filter(r => r.test_id === test.id)
                  const isOpen   = test.status === 'open'
                  const sections = test.sections || []
                  const totalQs  = sections.reduce((s, sec) => s + (sec.questions || []).length, 0)
                  return (
                    <Card key={test.id} className={styles.itemCard}>
                      <div className={styles.hwCardHeader}>
                        <span className={styles.taskIcon}>📆</span>
                        <div className={styles.hwInfo}>
                          <div className={styles.itemTitle}>{test.title}</div>
                          <div className={styles.itemMeta}>
                            {sections.length} section{sections.length !== 1 ? 's' : ''} · {totalQs} questions · {Math.round((test.time_limit || 3600) / 60)} min · {results.length} submitted
                          </div>
                        </div>
                      </div>
                      <div className={styles.hwFooter}>
                        <span className={styles.ungradedBadge} style={isOpen
                          ? { background:'rgba(78,218,120,0.12)', color:'#4eda78' }
                          : { background:'rgba(200,60,60,0.12)', color:'var(--error,#f55)' }
                        }>
                          {isOpen ? 'Open' : 'Closed'}
                        </span>
                        <div className={styles.hwActions}>
                          {isOpen && (
                            <button className={styles.liveBtn} onClick={() => navigate(`/teacher/monthly/${test.id}/live`)}>
                              <span className={styles.liveDot} />Live
                            </button>
                          )}
                          <button className={styles.resultsBtn} onClick={() => navigate(`/teacher/monthly/${test.id}/results`)}>Results</button>
                          <button className={styles.editHwBtn} onClick={() => navigate(`/teacher/monthly/${test.id}/edit`)}>Edit</button>
                          <button className={styles.editHwBtn} onClick={() => duplicateMonthlyTest(test)}>Duplicate</button>
                          <button className={styles.gradeBtn} onClick={async () => { if (window.confirm('Delete this monthly test?')) await deleteMonthlyTest(test.id) }}>Delete</button>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>

          {/* Homework */}
          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <h2 className="section-title" style={{ marginBottom: 0 }}>{t('teacher.homework')}</h2>
              <Button variant="primary" size="sm" onClick={() => navigate('/teacher/homework/new')}>{t('teacher.newHomework')}</Button>
            </div>
            {myHomework.length === 0 ? (
              <div className="empty-state"><p>{t('teacher.noHomework')}</p></div>
            ) : (
              <div className="grid-2">
                {myHomework.map(h => {
                  const subs = allSubs.filter(s => s.homeworkId === h.id)
                  const ungraded = subs.filter(s => s.grade === null || s.grade === undefined).length
                  const assignedCount = resolveAssignedStudents(h).length
                  return (
                    <Card key={h.id} className={styles.itemCard}>
                      <div className={styles.hwCardHeader}>
                        <span className={styles.taskIcon}><Icon name={taskTypeIcon[h.task_type] || '📋'} size={18} /></span>
                        <div className={styles.hwInfo}>
                          <div className={styles.itemTitle}>{h.title}</div>
                          <div className={styles.itemMeta}>
                            {t('teacher.hwDue', { date: h.dueDate || t('teacher.noDeadline'), n: assignedCount, s: assignedCount !== 1 ? 's' : '' })}
                          </div>
                        </div>
                      </div>
                      <div className={styles.hwFooter}>
                        <span className={styles.subCount}>{t('teacher.submitted', { done: subs.length, total: assignedCount })}</span>
                        {ungraded > 0 && <span className={styles.ungradedBadge}>{t('teacher.toGrade', { n: ungraded })}</span>}
                        <div className={styles.hwActions}>
                          <button className={styles.gradeBtn} onClick={() => navigate(`/teacher/homework/${h.id}/grade`)}>
                            {t('teacher.grade')}
                          </button>
                          <button className={styles.editHwBtn} onClick={() => navigate(`/teacher/homework/${h.id}/edit`)}>
                            {t('teacher.edit')}
                          </button>
                          <button className={styles.editHwBtn} onClick={() => duplicateHomework(h)}>
                            Duplicate
                          </button>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* ── Sidebar (desktop only, ≥900px) ── */}
        <aside className={styles.sidebar}>

          {/* Overview stats */}
          <div className={styles.sideCard}>
            <div className={styles.sideTitle}>Overview</div>
            <div className={styles.sideStatGrid}>
              <div className={styles.sideStatItem}>
                <span className={styles.sideStatNum}>{myModules.length}</span>
                <span className={styles.sideStatLbl}>{t('teacher.modules')}</span>
              </div>
              <div className={styles.sideStatItem}>
                <span className={styles.sideStatNum}>{myDecks.length}</span>
                <span className={styles.sideStatLbl}>{t('teacher.decks')}</span>
              </div>
              <div className={styles.sideStatItem}>
                <span className={styles.sideStatNum}>{myTests.length + myMonthlyTests.length}</span>
                <span className={styles.sideStatLbl}>Tests</span>
              </div>
              <div className={styles.sideStatItem}>
                <span className={styles.sideStatNum}>{myHomework.length}</span>
                <span className={styles.sideStatLbl}>{t('teacher.homework')}</span>
              </div>
            </div>
          </div>

          {/* Pending grading */}
          {pendingGrading > 0 && (
            <div className={styles.sideCardAlert}>
              <div className={styles.sideTitle}>Needs attention</div>
              <div className={styles.alertRow}>
                <span style={{ fontSize: '1.6rem' }}>📝</span>
                <div>
                  <div className={styles.alertNum}>{pendingGrading}</div>
                  <div className={styles.alertLbl}>submission{pendingGrading !== 1 ? 's' : ''} to grade</div>
                </div>
              </div>
            </div>
          )}

          {/* Groups */}
          {groups.length > 0 && (
            <div className={styles.sideCard}>
              <div className={styles.sideTitle}>Groups</div>
              <div className={styles.groupList}>
                {groups.slice(0, 6).map(g => (
                  <div key={g.id} className={styles.groupItem}>
                    <span>👥</span><span>{g.name}</span>
                  </div>
                ))}
                {groups.length > 6 && (
                  <div className={styles.groupMore}>+{groups.length - 6} more</div>
                )}
              </div>
            </div>
          )}

          {/* Analytics shortcut */}
          <div className={styles.sideCardAction} onClick={() => navigate('/teacher/analytics')}>
            <div className={styles.sideTitle}>Quick link</div>
            <div className={styles.actionTitle}>📊 {t('teacher.deckAnalytics')}</div>
            <div className={styles.actionSub}>{t('teacher.deckAnalyticsSub')}</div>
          </div>

        </aside>
      </div>
    </div>
  )
}
