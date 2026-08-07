import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useGamification } from '../../context/GamificationContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { calcLevel } from '../../utils/gamification.js'
import { isDue } from '../../utils/spacedRepetition.js'
import { Ring, Mascot } from '../../components/ui/EqKit.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './StudentDashboard.module.css'

const MOD_COLORS = ['#7C5CFC', '#FF8A33', '#2BA6FF', '#1FB585', '#FF5C93', '#FFB020']
const softTint = (hex) => `${hex}22`

export default function StudentDashboard() {
  const { currentUser } = useAuth()
  const { getModules, getLessons, getHomework, getSubmissions, getStudentGroups,
          isHomeworkAssignedToStudent, getProgress, getWeeklyTests, getWeeklyTestResults,
          getMonthlyTests, getMonthlyTestResults, getSubjects, getDecks, getCardReviews } = useData()
  const { getUserStats } = useGamification()
  const { t, lang } = useLanguage()
  const navigate = useNavigate()

  const stats = getUserStats(currentUser.id)
  const lvl = calcLevel(stats.totalXP)

  const today = new Date().toISOString().slice(0, 10)
  const allProgress = getProgress ? getProgress().filter(p => p.userId === currentUser.id) : []
  const todayProgress = allProgress.filter(p => p.sessionDate === today)
  const todayCards   = todayProgress.reduce((s, p) => s + (p.total  || 0), 0)
  const todayCorrect = todayProgress.reduce((s, p) => s + (p.score  || 0), 0)
  const todayAccuracy = todayCards > 0 ? Math.round((todayCorrect / todayCards) * 100) : 0
  const DAILY_GOAL = 10
  const goalPct  = Math.min(100, Math.round((todayCards / DAILY_GOAL) * 100))
  const cardsLeft = Math.max(0, DAILY_GOAL - todayCards)

  // 7-day streak strip (today last)
  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const iso = d.toISOString().slice(0, 10)
    const isToday = iso === today
    const dayCards = isToday ? todayCards
      : allProgress.filter(p => p.sessionDate === iso).reduce((s, p) => s + (p.total || 0), 0)
    let letter
    try { letter = d.toLocaleDateString(lang, { weekday: 'narrow' }) }
    catch { letter = d.toLocaleDateString('en', { weekday: 'narrow' }) }
    return { iso, letter, today: isToday, done: isToday ? todayCards >= DAILY_GOAL : dayCards > 0 }
  })

  // All-time stats for sidebar
  const allTimeCards    = allProgress.reduce((s, p) => s + (p.total  || 0), 0)
  const allTimeCorrect  = allProgress.reduce((s, p) => s + (p.score  || 0), 0)
  const allTimeAccuracy = allTimeCards > 0 ? Math.round((allTimeCorrect / allTimeCards) * 100) : 0

  const myGroups   = getStudentGroups(currentUser.id)
  const myGroupIds = myGroups.map(g => g.id)
  const allLessons = getLessons()
  const subjects   = getSubjects ? getSubjects() : []
  const myModules  = getModules().filter(m =>
    (m.assignedTo || []).includes(currentUser.id) ||
    (m.group_ids  || []).some(gid => myGroupIds.includes(gid))
  )

  const doneDecks = new Set(allProgress.map(p => p.deckId))
  const getModulePct = (mod) => {
    const lessons = allLessons.filter(l => (mod.lessonIds || []).includes(l.id))
    if (!lessons.length) return 0
    const deckIds = lessons.map(l => l.deckId).filter(Boolean)
    if (!deckIds.length) return 0
    return Math.round((deckIds.filter(id => doneDecks.has(id)).length / deckIds.length) * 100)
  }
  const subjectOf  = (mod) => subjects.find(s => s.id === mod.subjectId)
  const emojiOf    = (mod) => subjectOf(mod)?.icon || 'book'

  // Continue-learning target: first incomplete lesson across assigned modules
  let continueTarget = null
  for (const mod of myModules) {
    const lessons = allLessons.filter(l => (mod.lessonIds || []).includes(l.id))
    const idx = lessons.findIndex(l => l.deckId && !doneDecks.has(l.deckId))
    if (idx !== -1) {
      continueTarget = { mod, lesson: lessons[idx], index: idx, total: lessons.length, pct: getModulePct(mod) }
      break
    }
  }

  const allHomework = getHomework()
  const myHomework  = allHomework.filter(hw => isHomeworkAssignedToStudent(hw, currentUser.id))
  const submissions = getSubmissions().filter(s => s.studentId === currentUser.id)
  const pendingHw   = myHomework.filter(h => !submissions.find(s => s.homeworkId === h.id))
  const gradedSubs  = submissions.filter(s => s.grade != null).slice(-3).reverse()
  const isUrgent    = (hw) => {
    if (!hw.dueDate) return false
    return new Date(hw.dueDate).getTime() - Date.now() < 1000 * 60 * 60 * 48
  }

  const allTests   = getWeeklyTests()
  const myTestResults = getWeeklyTestResults().filter(r => r.student_id === currentUser.id)
  const availableTests = allTests.filter(t => {
    if (t.status !== 'open') return false
    const ok = (t.assigned_to || []).includes(currentUser.id) ||
               (t.group_ids   || []).some(gid => myGroupIds.includes(gid))
    return ok && !myTestResults.find(r => r.test_id === t.id)
  })
  const completedTests = allTests
    .filter(t => myTestResults.find(r => r.test_id === t.id)).slice(-3).reverse()

  const allMonthlyTests      = getMonthlyTests()
  const myMonthlyResults     = getMonthlyTestResults().filter(r => r.student_id === currentUser.id)
  const availableMonthlyTests = allMonthlyTests.filter(t => {
    if (t.status !== 'open') return false
    const ok = (t.assigned_to || []).includes(currentUser.id) ||
               (t.group_ids   || []).some(gid => myGroupIds.includes(gid))
    return ok && !myMonthlyResults.find(r => r.test_id === t.id)
  })

  // Spaced repetition: decks with cards due for review today
  const dueByDeck = {}
  getCardReviews().forEach(r => {
    if (r.student_id === currentUser.id && isDue(r)) {
      dueByDeck[r.deck_id] = (dueByDeck[r.deck_id] || 0) + 1
    }
  })
  const reviewDecks = getDecks().filter(d => dueByDeck[d.id])
  const totalDue = reviewDecks.reduce((s, d) => s + dueByDeck[d.id], 0)

  const taskIcon = { text: 'pencil', photo: '📸', voice: '🎙️', flashcard: '🃏', quiz: 'quiz' }
  const firstName = (currentUser.name || '').split(' ')[0]
  let weekday
  try { weekday = new Date().toLocaleDateString(lang, { weekday: 'long' }) }
  catch { weekday = new Date().toLocaleDateString('en', { weekday: 'long' }) }

  return (
    <div className={`eq ${styles.page}`}>
      <div className={styles.layout}>

        {/* ── Main column ── */}
        <div className={`${styles.main} eq-stagger`}>

          {/* 1 · Greeting row */}
          <div className={styles.greetRow}>
            <div>
              <div className="eq-eyebrow">{weekday}</div>
              <h1 className={styles.greetH1}>{t('eq.hi', { name: firstName })}</h1>
            </div>
            <div className={styles.statPills}>
              <span className="eq-stat-pill" style={{ color: 'var(--streak)' }}><Icon name="flame" size={16} /> {stats.currentStreak}</span>
              {(stats.streakFreezes || 0) > 0 && (
                <span className="eq-stat-pill" style={{ color: 'var(--sky)' }} title="Streak freezes — they save your streak if you miss a day">
                  🧊 {stats.streakFreezes}
                </span>
              )}
              <span className="eq-stat-pill" style={{ color: 'var(--gold)' }}><Icon name="star" size={16} /> {stats.totalXP.toLocaleString()}</span>
            </div>
          </div>

          {/* 2 · Mascot tip */}
          <div className={styles.mascotRow}>
            <Mascot message={cardsLeft === 0 ? t('eq.mascotDone') : t('eq.mascotGoal', { n: cardsLeft })} />
          </div>

          {/* 3 · Continue-learning hero */}
          {continueTarget && (
            <button className={`${styles.heroCard} eq-tap`}
              onClick={() => navigate(`/modules/${continueTarget.mod.id}/lessons/${continueTarget.lesson.id}`)}>
              <div className={styles.heroGrad}>
                <div className={styles.heroEmoji}><Icon name={emojiOf(continueTarget.mod)} size={28} /></div>
                <div className={styles.heroBody}>
                  <div className={styles.heroEyebrow}>{t('eq.continueLearning')}</div>
                  <div className={styles.heroTitle}>{continueTarget.lesson.title}</div>
                  <div className={styles.heroSub}>{continueTarget.mod.title}</div>
                  <div className={styles.heroTrackRow}>
                    <div className={styles.heroTrack}>
                      <div className={styles.heroTrackFill} style={{ width: `${continueTarget.pct}%` }} />
                    </div>
                    <span className={styles.heroPct}>{continueTarget.pct}%</span>
                  </div>
                </div>
              </div>
              <div className={styles.heroFooter}>
                <span className={styles.heroFooterL}>{t('eq.lessonNof', { i: continueTarget.index + 1, n: continueTarget.total })}</span>
                <span className={styles.heroFooterR}>{t('eq.resume')}</span>
              </div>
            </button>
          )}

          {/* 4 · Daily goal + streak week */}
          <div className={styles.goalCard}>
            <div className={styles.goalRow}>
              <Ring pct={goalPct} size={64} stroke={8}
                color={goalPct >= 100 ? 'var(--success)' : 'var(--streak)'}>
                <span className={styles.ringText}>{todayCards}/{DAILY_GOAL}</span>
              </Ring>
              <div className={styles.goalInfo}>
                <h3 className={styles.goalTitle}>{t('eq.dailyGoal')}</h3>
                <p className={styles.goalSub}>
                  {cardsLeft === 0 ? t('eq.doneToday') : t('eq.moreCards', { n: cardsLeft })}
                </p>
              </div>
            </div>
            <div className={styles.goalDivider} />
            <div className={styles.weekStrip}>
              {weekDays.map(d => (
                <div key={d.iso} className={styles.dayCol}>
                  <div className={`${styles.dayCircle} ${d.done ? styles.dayDone : d.today ? styles.dayToday : styles.dayFuture}`}>
                    {d.done ? <Icon name="flame" size={16} /> : ''}
                  </div>
                  <span className={`${styles.dayLabel} ${d.today ? styles.dayLabelToday : ''}`}>{d.letter}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Level / XP — mobile only (sidebar shows it on desktop) */}
          <div className={`${styles.sideCard} ${styles.levelMobile}`}>
            <div className={styles.levelPill}>
              <span className={styles.levelNum}>Lv {lvl.level}</span>
              <span className={styles.levelLabel}>{lvl.label}</span>
            </div>
            <div className={styles.xpMeta}>
              <span>{stats.totalXP.toLocaleString()} XP</span>
              <span>{lvl.nextXP.toLocaleString()} XP</span>
            </div>
            <div className={styles.track}>
              <div className={styles.fill} style={{ width: `${lvl.progress}%` }} />
            </div>
          </div>

          {/* Smart Review — spaced repetition queue */}
          {totalDue > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="quiz" size={20} /> Smart Review</h2>
                <span className={styles.countChip}>{totalDue} due</span>
              </div>
              {reviewDecks.map(d => (
                <button key={d.id} className={`${styles.listCard} eq-tap`}
                  onClick={() => navigate(`/study/${d.id}?cards=due&from=/student`)}>
                  <span className={styles.listIcon} style={{ background: 'var(--sky-soft)' }}>🃏</span>
                  <div className={styles.listInfo}>
                    <div className={styles.listTitle}>{d.title}</div>
                    <div className={styles.listSub}>
                      {dueByDeck[d.id]} card{dueByDeck[d.id] !== 1 ? 's' : ''} due for review
                    </div>
                  </div>
                  <span className={styles.joinBadge}>Review</span>
                </button>
              ))}
            </section>
          )}

          {/* Weekly tests */}
          {availableTests.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>{t('student.weeklyTests')}</h2>
                <span className={styles.countChip}>{availableTests.length}</span>
              </div>
              {availableTests.map(test => (
                <button key={test.id} className={`${styles.listCard} eq-tap`} onClick={() => navigate(`/tests/${test.id}`)}>
                  <span className={styles.listIcon} style={{ background: 'var(--primary-soft)' }}>📋</span>
                  <div className={styles.listInfo}>
                    <div className={styles.listTitle}>{test.title}</div>
                    <div className={styles.listSub}>{t('student.questionsMin', { q: (test.questions || []).length, m: Math.round((test.time_limit || 600) / 60) })}</div>
                  </div>
                  <span className={styles.joinBadge}>{t('student.joinTest')}</span>
                </button>
              ))}
            </section>
          )}

          {/* Monthly tests */}
          {availableMonthlyTests.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>Monthly Tests</h2>
                <span className={styles.countChip}>{availableMonthlyTests.length}</span>
              </div>
              {availableMonthlyTests.map(test => {
                const sections = test.sections || []
                const totalQs  = sections.reduce((s, sec) => s + (sec.questions || []).length, 0)
                return (
                  <button key={test.id} className={`${styles.listCard} eq-tap`} onClick={() => navigate(`/monthly/${test.id}`)}>
                    <span className={styles.listIcon} style={{ background: 'var(--gold-soft)' }}>📆</span>
                    <div className={styles.listInfo}>
                      <div className={styles.listTitle}>{test.title}</div>
                      <div className={styles.listSub}>
                        {sections.length} section{sections.length !== 1 ? 's' : ''} · {totalQs} questions · {Math.round((test.time_limit || 3600) / 60)} min
                      </div>
                    </div>
                    <span className={styles.joinBadge}>Start</span>
                  </button>
                )
              })}
            </section>
          )}

          {/* 5 · Subjects / modules */}
          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>{t('eq.yourSubjects')}</h2>
              <button className={styles.seeAll} onClick={() => navigate('/learn')}>{t('eq.seeAll')}</button>
            </div>
            {myModules.length === 0 ? (
              <div className={styles.empty}>{t('student.noModules')}</div>
            ) : (
              <div className={styles.subjectsGrid}>
                {myModules.map((mod, i) => {
                  const lessons = allLessons.filter(l => (mod.lessonIds || []).includes(l.id))
                  const pct = getModulePct(mod)
                  const color = subjectOf(mod)?.color || MOD_COLORS[i % MOD_COLORS.length]
                  return (
                    <button key={mod.id} className={`${styles.subjectCard} eq-tap`} onClick={() => navigate(`/modules/${mod.id}`)}>
                      <div className={styles.subjectIcon} style={{ background: softTint(color) }}><Icon name={emojiOf(mod)} size={22} /></div>
                      <h3 className={styles.subjectName}>{mod.title}</h3>
                      <div className={styles.subjectSub}>{t('eq.lessonsN', { n: lessons.length })}</div>
                      <div className={styles.subjectTrack}>
                        <div className={styles.subjectFill} style={{ width: `${pct}%`, background: color }} />
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* 6 · Homework */}
          {pendingHw.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>{t('eq.homework')}</h2>
                <span className={styles.urgentChip}>{t('eq.nDue', { n: pendingHw.length })}</span>
              </div>
              {pendingHw.map(hw => {
                const urgent = isUrgent(hw)
                return (
                  <button key={hw.id} className={`${styles.listCard} eq-tap`} onClick={() => navigate(`/homework/${hw.id}`)}>
                    <span className={styles.listIcon} style={{ background: urgent ? 'var(--error-soft)' : 'var(--surface-3)' }}>
                      <Icon name={taskIcon[hw.task_type] || '📋'} size={20} />
                    </span>
                    <div className={styles.listInfo}>
                      <div className={styles.listTitle}>{hw.title}</div>
                      {hw.dueDate && (
                        <div className={styles.listSub} style={urgent ? { color: 'var(--error)' } : undefined}>
                          {t('eq.due', { date: hw.dueDate })}
                        </div>
                      )}
                    </div>
                    <span className={styles.chevron}>›</span>
                  </button>
                )
              })}
            </section>
          )}

          {/* Recent grades */}
          {gradedSubs.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>{t('student.recentGrades')}</h2>
              </div>
              <div className={styles.gradesRow}>
                {gradedSubs.map(s => {
                  const hw = allHomework.find(h => h.id === s.homeworkId)
                  return (
                    <button key={s.id} className={`${styles.gradeCard} eq-tap`} onClick={() => navigate(`/homework/${s.homeworkId}`)}>
                      <div className={styles.gradeScore}>{s.grade}<span className={styles.gradeUnit}>/100</span></div>
                      <div className={styles.gradeLabel}>{hw?.title || 'HW'}</div>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Test results */}
          {completedTests.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>{t('student.testResults')}</h2>
              </div>
              <div className={styles.gradesRow}>
                {completedTests.map(test => {
                  const res = myTestResults.find(r => r.test_id === test.id)
                  return (
                    <button key={test.id} className={`${styles.gradeCard} eq-tap`} onClick={() => navigate(`/tests/${test.id}`)}>
                      <div className={styles.gradeScore}>{res?.score ?? '—'}<span className={styles.gradeUnit}>%</span></div>
                      <div className={styles.gradeLabel}>{test.title}</div>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Groups — mobile fallback (sidebar shows it on desktop) */}
          {myGroups.length > 0 && (
            <section className={`${styles.section} ${styles.groupsMobile}`}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>{t('student.myGroups')}</h2>
              </div>
              <div className={styles.groupRow}>
                {myGroups.map(g => (
                  <div key={g.id} className={styles.groupChip}>
                    <span>👥</span><span>{g.name}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* ── Sidebar (desktop only, ≥900px) ── */}
        <aside className={styles.sidebar}>

          <div className={styles.sideCard}>
            <div className={styles.sideEyebrow}>Progress</div>
            <div className={styles.levelPill}>
              <span className={styles.levelNum}>Lv {lvl.level}</span>
              <span className={styles.levelLabel}>{lvl.label}</span>
            </div>
            <div className={styles.xpMeta}>
              <span>{stats.totalXP.toLocaleString()} XP</span>
              <span>{lvl.nextXP.toLocaleString()} XP</span>
            </div>
            <div className={styles.track}>
              <div className={styles.fill} style={{ width: `${lvl.progress}%` }} />
            </div>
          </div>

          <div className={styles.sideCard}>
            <div className={styles.sideEyebrow}>All-time</div>
            <div className={styles.sideGrid}>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{stats.totalSessions}</span>
                <span className={styles.sideLbl}>{t('student.sessions')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{allTimeCards.toLocaleString()}</span>
                <span className={styles.sideLbl}>{t('student.cards')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{allTimeAccuracy}%</span>
                <span className={styles.sideLbl}>{t('student.accuracy')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{stats.longestStreak}</span>
                <span className={styles.sideLbl} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>Best <Icon name="flame" size={13} /></span>
              </div>
            </div>
          </div>

          <div className={styles.sideCard}>
            <div className={styles.sideEyebrow}>Today</div>
            <div className={styles.sideGrid}>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{todayProgress.length}</span>
                <span className={styles.sideLbl}>{t('student.sessions')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{todayCards}</span>
                <span className={styles.sideLbl}>{t('student.cards')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{todayAccuracy}%</span>
                <span className={styles.sideLbl}>{t('student.accuracy')}</span>
              </div>
              <div className={styles.sideStat}>
                <span className={styles.sideNum}>{stats.currentStreak}</span>
                <span className={styles.sideLbl}>{t('student.streak')}</span>
              </div>
            </div>
          </div>

          {myGroups.length > 0 && (
            <div className={styles.sideCard}>
              <div className={styles.sideEyebrow}>{t('student.myGroups')}</div>
              <div className={styles.groupRow}>
                {myGroups.map(g => (
                  <div key={g.id} className={styles.groupChip}>
                    <span>👥</span><span>{g.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </aside>
      </div>
    </div>
  )
}
