import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import styles from './HomeworkGrading.module.css'

export default function HomeworkGrading() {
  const { homeworkId } = useParams()
  const { currentUser } = useAuth()
  const { getHomework, getSubmissions, getUsers, gradeSubmission, resolveAssignedStudents, isHomeworkAssignedToStudent } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const hw = getHomework().find(h => h.id === homeworkId)
  const allSubmissions = getSubmissions().filter(s => s.homeworkId === homeworkId)
  const users = getUsers()

  const [gradeInputs, setGradeInputs] = useState({})
  const [feedbackInputs, setFeedbackInputs] = useState({})
  const [saving, setSaving] = useState({})
  const [activeTab, setActiveTab] = useState('submitted')

  if (!hw) return <div className="page"><p>{t('teacher.hwNotFound')}</p></div>

  const assignedStudentIds = resolveAssignedStudents(hw)
  const assignedStudents = users.filter(u => assignedStudentIds.includes(u.id))
  const submittedIds = new Set(allSubmissions.map(s => s.studentId))
  const pendingStudents = assignedStudents.filter(s => !submittedIds.has(s.id))

  const handleGrade = async (sub) => {
    const g = gradeInputs[sub.id]
    const f = feedbackInputs[sub.id] || ''
    if (g === undefined || g === '') return
    setSaving(prev => ({ ...prev, [sub.id]: true }))
    await gradeSubmission(sub.id, Number(g), f)
    setSaving(prev => ({ ...prev, [sub.id]: false }))
  }

  const getStudentName = (id) => users.find(u => u.id === id)?.name || 'Unknown'
  const getStudentColor = (id) => users.find(u => u.id === id)?.avatarColor || '#888'

  const taskTypeLabel = {
    text: t('teacher.taskTypeText'),
    photo: t('teacher.taskTypePhoto'),
    voice: t('teacher.taskTypeVoice'),
    flashcard: t('teacher.taskTypeFlashcard'),
    quiz: t('teacher.taskTypeQuiz'),
  }

  return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>{t('teacher.backToDashboard')}</button>
      <h1 className="page-title">{hw.title}</h1>
      <div className={styles.meta}>
        <span className={styles.chip}>{taskTypeLabel[hw.task_type] || t('teacher.taskTypeDefault')}</span>
        {hw.dueDate && <span className={styles.due}>{t('student.due', { date: hw.dueDate })}</span>}
        <span className={styles.stat}>{t('teacher.submitted', { done: allSubmissions.length, total: assignedStudents.length })}</span>
      </div>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${activeTab === 'submitted' ? styles.tabActive : ''}`} onClick={() => setActiveTab('submitted')}>
          {t('teacher.submittedTab', { n: allSubmissions.length })}
        </button>
        <button className={`${styles.tab} ${activeTab === 'pending' ? styles.tabActive : ''}`} onClick={() => setActiveTab('pending')}>
          {t('teacher.pendingTab', { n: pendingStudents.length })}
        </button>
      </div>

      {activeTab === 'submitted' && (
        <div className={styles.submissionList}>
          {allSubmissions.length === 0 && (
            <div className="empty-state"><p>{t('teacher.noSubmissions')}</p></div>
          )}
          {allSubmissions.map(sub => {
            const currentGrade = gradeInputs[sub.id] !== undefined ? gradeInputs[sub.id] : (sub.grade ?? '')
            const currentFeedback = feedbackInputs[sub.id] !== undefined ? feedbackInputs[sub.id] : (sub.grade_feedback || '')
            const alreadyGraded = sub.grade !== null && sub.grade !== undefined
            const color = getStudentColor(sub.studentId)

            return (
              <Card key={sub.id} className={styles.submissionCard}>
                <div className={styles.submissionHeader}>
                  <span className={styles.sAvatar} style={{ background: color || '#888' }}>
                    {(getStudentName(sub.studentId) || '?')[0]}
                  </span>
                  <div className={styles.studentInfo}>
                    <span className={styles.studentName}>{getStudentName(sub.studentId)}</span>
                    <span className={styles.submittedAt}>
                      {t('teacher.submittedAt', { date: sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString() : '—' })}
                    </span>
                  </div>
                  {alreadyGraded && (
                    <div className={styles.gradeBadge}>{sub.grade}/100</div>
                  )}
                </div>

                {/* Text answer */}
                {sub.answer && (
                  <div className={styles.answerBlock}>
                    <div className={styles.answerLabel}>{t('teacher.writtenAnswer')}</div>
                    <p className={styles.answerText}>{sub.answer}</p>
                  </div>
                )}

                {/* Photo */}
                {sub.image_url && (
                  <div className={styles.answerBlock}>
                    <div className={styles.answerLabel}>{t('teacher.photoAnswer')}</div>
                    <img src={sub.image_url} alt="Student submission" className={styles.submissionImg} />
                  </div>
                )}

                {/* Voice */}
                {sub.voice_url && (
                  <div className={styles.answerBlock}>
                    <div className={styles.answerLabel}>{t('teacher.voiceAnswer')}</div>
                    <audio controls src={sub.voice_url} className={styles.audio} />
                  </div>
                )}

                {/* Quiz answers */}
                {sub.quiz_answers && hw.questions?.length > 0 && (
                  <div className={styles.answerBlock}>
                    <div className={styles.answerLabel}>{t('teacher.quizAnswers')}</div>
                    {hw.questions.map((q, qi) => {
                      const studentAnswer = sub.quiz_answers[q.id]
                      const isCorrect = studentAnswer === q.correct
                      return (
                        <div key={q.id} className={styles.quizRow}>
                          <span className={isCorrect ? styles.correct : styles.wrong}>
                            {isCorrect ? '✓' : '✗'}
                          </span>
                          <span className={styles.quizQ}>Q{qi + 1}: {q.text}</span>
                          <span className={styles.quizA}>
                            {q.options[studentAnswer] || '—'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Grade form */}
                {sub.grade_feedback && !feedbackInputs[sub.id] && (
                  <div className={styles.feedbackBlock}>
                    <span className={styles.answerLabel}>{t('teacher.teacherFeedback')}</span>
                    <span className={styles.feedbackText}>{sub.grade_feedback}</span>
                  </div>
                )}

                <div className={styles.gradeForm}>
                  <div className={styles.gradeRow}>
                    <label className={styles.gradeLabel}>{t('teacher.gradeLabel')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className={styles.gradeInput}
                      value={currentGrade}
                      onChange={e => setGradeInputs(prev => ({ ...prev, [sub.id]: e.target.value }))}
                      placeholder="0–100"
                    />
                  </div>
                  <div className={styles.gradeRow}>
                    <label className={styles.gradeLabel}>{t('teacher.feedbackLabel')}</label>
                    <input
                      className={styles.feedbackInput}
                      value={currentFeedback}
                      onChange={e => setFeedbackInputs(prev => ({ ...prev, [sub.id]: e.target.value }))}
                      placeholder={t('teacher.feedbackPlaceholder')}
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={saving[sub.id]}
                    onClick={() => handleGrade(sub)}
                  >
                    {saving[sub.id] ? t('teacher.saving') : alreadyGraded ? t('teacher.updateGrade') : t('teacher.saveGrade')}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {activeTab === 'pending' && (
        <div className={styles.pendingList}>
          {pendingStudents.length === 0 && (
            <div className="empty-state"><p>{t('teacher.allSubmitted')}</p></div>
          )}
          {pendingStudents.map(s => (
            <Card key={s.id} className={styles.pendingCard}>
              <span className={styles.sAvatar} style={{ background: s.avatarColor || '#888' }}>{(s.name || '?')[0]}</span>
              <span className={styles.pendingName}>{s.name}</span>
              <span className={styles.pendingBadge}>{t('teacher.notSubmitted')}</span>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
