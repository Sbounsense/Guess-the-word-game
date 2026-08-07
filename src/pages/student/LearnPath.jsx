import { Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { Mascot } from '../../components/ui/EqKit.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './LearnPath.module.css'

const NODE_EMOJIS = ['book', 'pencil', 'quiz', '🗺️', 'target', '🧩', 'rocket', 'sparkle', '🎨', '🔤', '💬', 'trophy']

export default function LearnPath() {
  const { currentUser } = useAuth()
  const { getModules, getLessons, getSubjects, getStudentGroups, getProgress } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const myGroupIds = getStudentGroups(currentUser.id).map(g => g.id)
  const myModules = getModules().filter(m =>
    (m.assignedTo || []).includes(currentUser.id) ||
    (m.group_ids  || []).some(gid => myGroupIds.includes(gid))
  )
  const allLessons = getLessons()
  const subjects = getSubjects()
  const doneDecks = new Set(
    getProgress()
      .filter(p => p.userId === currentUser.id)
      .map(p => p.deckId)
      .filter(Boolean)
  )

  if (myModules.length === 0) {
    return (
      <div className="eq">
        <div className="eq-pad">
          <div className={styles.emptyState}>
            <Mascot message={t('student.noModules')} size={56} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="eq">
      <div className={`${styles.wrap} eq-stagger`}>
        {myModules.map((mod, mi) => {
          const lessons = (mod.lessonIds || [])
            .map(id => allLessons.find(l => l.id === id))
            .filter(Boolean)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          const subject = subjects.find(s => s.id === mod.subjectId)

          // done = completed per progress data; reading-only lessons (no deck)
          // count as passed once any later lesson is done, so they never block the path
          const rawDone = lessons.map(l => l.deckId ? doneDecks.has(l.deckId) : false)
          const done = lessons.map((l, i) =>
            rawDone[i] || (!l.deckId && rawDone.slice(i + 1).some(Boolean))
          )
          const firstIncomplete = done.findIndex(f => !f)
          const states = lessons.map((_, i) =>
            done[i] ? 'done' : i === firstIncomplete ? 'current' : 'locked'
          )
          const doneCount = done.filter(Boolean).length

          return (
            <section key={mod.id} className={styles.unit}>

              {/* unit banner */}
              <div className={`eq-card ${styles.banner}`}>
                <div className={styles.bannerInfo}>
                  <div className={styles.bannerEyebrow}>
                    {t('eq.unit', { n: mi + 1 })}{subject ? ` · ${subject.label.toUpperCase()}` : ''}
                  </div>
                  <div className={styles.bannerTitle}>{mod.title}</div>
                  <div className={styles.bannerSub}>
                    {t('eq.lessonsProgress', { done: doneCount, total: lessons.length })}
                  </div>
                </div>
                <div className={styles.bannerEmoji}><Icon name={subject?.icon || 'book'} size={28} /></div>
              </div>

              {/* lesson path */}
              <div className={styles.path}>
                {lessons.map((lesson, i) => {
                  const state = states[i]
                  const isDone = state === 'done'
                  const isCurrent = state === 'current'
                  const isLocked = state === 'locked'
                  const offset = i % 2 === 0 ? -52 : 52
                  return (
                    <Fragment key={lesson.id}>
                      {i > 0 && <div className={`eq-path-line ${states[i - 1] === 'done' ? 'done' : 'todo'}`} />}
                      <div className={styles.nodeWrap} style={{ '--offset': `${offset}px` }}>
                        {isCurrent && (
                          <div className={`eq-pop ${styles.startBubble}`}>
                            {t('eq.start')}
                            <span className={styles.startTail} />
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => navigate(`/modules/${mod.id}/lessons/${lesson.id}`)}
                          className={[
                            styles.node,
                            isDone ? styles.nodeDone : isCurrent ? styles.nodeCurrent : styles.nodeLocked,
                            isCurrent ? 'eq-float' : '',
                          ].join(' ')}
                        >
                          {isDone && <span className={styles.doneChip}><Icon name="check" size={14} /></span>}
                          <span className={styles.nodeEmoji}>
                            <Icon name={isLocked ? 'lock' : NODE_EMOJIS[i % NODE_EMOJIS.length]} size={22} />
                          </span>
                        </button>
                        <span className={`${styles.nodeLabel} ${isLocked ? styles.nodeLabelLocked : ''}`}>
                          {lesson.title}
                        </span>
                      </div>
                    </Fragment>
                  )
                })}
              </div>

            </section>
          )
        })}
      </div>
    </div>
  )
}
