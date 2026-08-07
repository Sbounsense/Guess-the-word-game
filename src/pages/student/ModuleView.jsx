import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './ModuleView.module.css'

const LESSON_EMOJIS = ['book', 'pencil', 'quiz', '🗺️', 'target', '🧩', 'rocket', 'sparkle', '🎨', '🔤', '💬', 'trophy']

export default function ModuleView() {
  const { moduleId } = useParams()
  const { currentUser } = useAuth()
  const { getModules, getLessons, getSubjects, getProgress } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const mod = getModules().find(m => m.id === moduleId)
  if (!mod) {
    return (
      <div className="eq">
        <div className="eq-pad">
          <div className={styles.notFound}>{t('module.notFound')}</div>
        </div>
      </div>
    )
  }

  const lessons = (mod.lessonIds || [])
    .map(id => getLessons().find(l => l.id === id))
    .filter(Boolean)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const subject = (getSubjects ? getSubjects() : []).find(s => s.id === mod.subjectId)
  const doneDecks = new Set(
    (getProgress ? getProgress() : [])
      .filter(p => p.userId === currentUser?.id)
      .map(p => p.deckId)
      .filter(Boolean)
  )
  const isDone = (lesson) => !!lesson.deckId && doneDecks.has(lesson.deckId)
  const doneCount = lessons.filter(isDone).length

  return (
    <div className="eq">
      <div className="eq-pad eq-stagger">
        <button className={`eq-chip ${styles.back}`} onClick={() => navigate('/student')}>
          {t('module.back')}
        </button>

        {/* Module banner */}
        <div className={`eq-card ${styles.banner}`}>
          <div className={styles.bannerInfo}>
            <div className={styles.bannerEyebrow}>
              {subject ? subject.label.toUpperCase() : t('module.lessonsCount', { n: lessons.length })}
            </div>
            <h1 className={styles.bannerTitle}>{mod.title}</h1>
            <div className={styles.bannerSub}>
              {t('eq.lessonsProgress', { done: doneCount, total: lessons.length })}
            </div>
          </div>
          <div className={styles.bannerEmoji}><Icon name={subject?.icon || 'book'} size={28} /></div>
        </div>

        {/* Lesson list */}
        <div className={styles.list}>
          {lessons.map((lesson, i) => {
            const done = isDone(lesson)
            return (
              <button
                key={lesson.id}
                className={`eq-card eq-tap ${styles.lessonRow}`}
                onClick={() => navigate(`/modules/${moduleId}/lessons/${lesson.id}`)}
              >
                <span
                  className={styles.tile}
                  style={{ background: done ? 'var(--success-soft)' : 'var(--primary-soft)' }}
                >
                  <Icon name={LESSON_EMOJIS[i % LESSON_EMOJIS.length]} size={22} />
                </span>
                <span className={styles.info}>
                  <span className={styles.title}>{lesson.title}</span>
                  {lesson.deckId && (
                    <span className={styles.sub} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="book" size={12} /> {t('module.practiceIncluded')}</span>
                  )}
                </span>
                {done && <span className={styles.doneChip}><Icon name="check" size={14} /></span>}
                <span className={styles.chevron}>›</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
