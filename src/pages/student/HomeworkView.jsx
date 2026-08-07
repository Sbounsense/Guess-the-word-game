import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { genId } from '../../utils/id.js'
import Icon from '../../components/icons/Icon.jsx'
import styles from './HomeworkView.module.css'

export default function HomeworkView() {
  const { homeworkId } = useParams()
  const { getHomework, getDeck, getSubmissions, saveSubmission, uploadFile } = useData()
  const { currentUser } = useAuth()
  const navigate = useNavigate()

  const hw = getHomework().find(h => h.id === homeworkId)
  const existing = getSubmissions().find(s => s.homeworkId === homeworkId && s.studentId === currentUser.id)
  const deck = hw?.deckId ? getDeck(hw.deckId) : null

  const [textAnswer, setTextAnswer]   = useState('')
  const [imageFile, setImageFile]     = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [submitting, setSubmitting]   = useState(false)
  const [submitted, setSubmitted]     = useState(!!existing)

  // Voice recorder state
  const [recording, setRecording]     = useState(false)
  const [audioBlob, setAudioBlob]     = useState(null)
  const [audioUrl, setAudioUrl]       = useState(null)
  const mediaRecorderRef              = useRef(null)
  const chunksRef                     = useRef([])

  if (!hw) {
    return (
      <div className="eq">
        <div className="eq-pad">
          <div className={styles.notFound}>Homework not found.</div>
        </div>
      </div>
    )
  }

  const taskType = hw.task_type || 'text'
  const isUrgent = hw.dueDate
    ? new Date(hw.dueDate).getTime() - Date.now() < 1000 * 60 * 60 * 48
    : false

  // ── Image handling ───────────────────────────────────────────────────────
  const handleImageSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  // ── Voice recorder ───────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      mediaRecorderRef.current = mr
      chunksRef.current = []
      mr.ondataavailable = e => chunksRef.current.push(e.data)
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach(t => t.stop())
      }
      mr.start()
      setRecording(true)
    } catch {
      alert('Microphone access denied. Please allow microphone access.')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  // ── Quiz ─────────────────────────────────────────────────────────────────
  const setQuizAnswer = (questionId, optionIdx) =>
    setQuizAnswers(prev => ({ ...prev, [questionId]: optionIdx }))

  const quizComplete = hw.questions?.length > 0 &&
    hw.questions.every(q => quizAnswers[q.id] !== undefined)

  // ── Submit ───────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e?.preventDefault()
    setSubmitting(true)

    let imageUrl = null
    let voiceUrl = null

    if (taskType === 'photo' && imageFile) {
      const path = `${currentUser.id}-${genId('img')}-${imageFile.name}`
      imageUrl = await uploadFile('homework-files', imageFile, path)
    }

    if (taskType === 'voice' && audioBlob) {
      const path = `${currentUser.id}-${genId('voice')}.webm`
      voiceUrl = await uploadFile('homework-files', audioBlob, path)
    }

    await saveSubmission({
      homeworkId,
      studentId: currentUser.id,
      answer: taskType === 'text' ? textAnswer : null,
      image_url: imageUrl,
      voice_url: voiceUrl,
      quiz_answers: taskType === 'quiz' ? quizAnswers : null,
      score: null,
      total: null,
    })
    setSubmitting(false)
    setSubmitted(true)
  }

  // ── Show grade if already submitted ─────────────────────────────────────
  if (submitted || existing) {
    const sub = existing || getSubmissions().find(s => s.homeworkId === homeworkId && s.studentId === currentUser.id)
    const hasGrade = sub && (sub.grade !== null && sub.grade !== undefined)
    return (
      <div className="eq">
        <div className="eq-pad eq-stagger">
          <button className={`eq-chip ${styles.back}`} onClick={() => navigate('/student')}>← Dashboard</button>
          <h1 className={styles.pageTitle}>{hw.title}</h1>

          <div className={`eq-card ${styles.doneCard}`}>
            <span className={styles.doneTile}><Icon name="check" size={24} /></span>
            <div className={styles.doneInfo}>
              <div className={styles.doneTitle}>Homework submitted!</div>
              <div className={styles.doneSub}>Your teacher will review it.</div>
            </div>
            <span className={hasGrade ? styles.gradedChip : styles.pendingChip}>
              {hasGrade ? 'Graded' : 'Pending'}
            </span>
          </div>

          {hasGrade && (
            <div className={`eq-card ${styles.gradeCard}`}>
              <div className={styles.gradeHeader}>
                <span className={styles.gradeTile}><Icon name="target" size={22} /></span>
                <div>
                  <div className={styles.gradeLabel}>Your Grade</div>
                  <div className={styles.gradeScore}>{sub.grade}<span className={styles.gradeUnit}>/100</span></div>
                </div>
              </div>
              {sub.grade_feedback && (
                <div className={styles.gradeFeedback}>
                  <div className={styles.feedbackLabel}>Teacher feedback</div>
                  <p className={styles.feedbackText}>{sub.grade_feedback}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="eq">
      <div className="eq-pad eq-stagger">
        <button className={`eq-chip ${styles.back}`} onClick={() => navigate('/student')}>← Dashboard</button>
        <h1 className={styles.pageTitle}>{hw.title}</h1>
        {hw.dueDate && (
          <span className={`${styles.dueChip} ${isUrgent ? styles.dueUrgent : ''}`}>
            ⏰ Due: {hw.dueDate}
          </span>
        )}

        <div className={`eq-card ${styles.instructions}`}>
          <h3 className={styles.instrTitle}>Instructions</h3>
          <p className={styles.instrText}>{hw.instructions}</p>
        </div>

        {/* PDF attachment */}
        {hw.pdf_url && (
          <a href={hw.pdf_url} target="_blank" rel="noreferrer" className={`eq-card eq-tap ${styles.pdfCard}`}>
            <span className={styles.pdfTile}><Icon name="scroll" size={20} /></span>
            <span className={styles.pdfName}>Download Attached PDF</span>
            <span className={styles.chevron}>›</span>
          </a>
        )}

        {/* Flashcard type */}
        {taskType === 'flashcard' && deck && (
          <div className={`eq-card ${styles.deckCard}`}>
            <div className={styles.deckInfo}>
              <span className={styles.deckTile}><Icon name="book" size={20} /></span>
              <div>
                <div className={styles.deckTitle}>{deck.title}</div>
                <div className={styles.deckCount}>{deck.cards.length} cards</div>
              </div>
            </div>
            <button className="eq-btn" onClick={() => navigate(`/study/${deck.id}?from=/homework/${homeworkId}`)}>
              Play Game →
            </button>
          </div>
        )}

        {/* Text answer */}
        {taskType === 'text' && (
          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.label}>Your answer</label>
            <textarea
              className={styles.textarea}
              value={textAnswer}
              onChange={e => setTextAnswer(e.target.value)}
              placeholder="Write your answer here…"
              rows={6}
              required
            />
            <button type="submit" className="eq-btn" disabled={submitting || !textAnswer.trim()}>
              {submitting ? 'Submitting…' : 'Submit Homework'}
            </button>
          </form>
        )}

        {/* Photo upload */}
        {taskType === 'photo' && (
          <div className={styles.form}>
            <label className={styles.label}>Upload a photo</label>
            <p className={styles.hint}>Take a photo or choose an image from your device.</p>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className={styles.fileInput}
              onChange={handleImageSelect}
            />
            {imagePreview && (
              <img src={imagePreview} alt="Preview" className={styles.previewImg} />
            )}
            <button className="eq-btn" disabled={submitting || !imageFile} onClick={handleSubmit}>
              {submitting ? 'Uploading…' : 'Submit Photo'}
            </button>
          </div>
        )}

        {/* Voice recording */}
        {taskType === 'voice' && (
          <div className={styles.form}>
            <label className={styles.label}>Record a voice message</label>
            <p className={styles.hint}>Press record, speak your answer, then press stop and submit.</p>

            <div className={styles.recorderControls}>
              {!recording ? (
                <button
                  type="button"
                  className={`${styles.recBtn} ${styles.recStart}`}
                  onClick={startRecording}
                  disabled={!!audioBlob}
                >
                  🎙️ {audioBlob ? 'Recorded' : 'Start Recording'}
                </button>
              ) : (
                <button type="button" className={`${styles.recBtn} ${styles.recStop}`} onClick={stopRecording}>
                  ⏹ Stop Recording
                </button>
              )}
              {recording && <span className={styles.recIndicator}>● Recording…</span>}
            </div>

            {audioUrl && (
              <div className={styles.audioPreview}>
                <audio controls src={audioUrl} className={styles.audio} />
                <button type="button" className={styles.reRecordBtn} onClick={() => { setAudioBlob(null); setAudioUrl(null) }}>
                  Re-record
                </button>
              </div>
            )}

            {audioBlob && (
              <button className="eq-btn" disabled={submitting} onClick={handleSubmit}>
                {submitting ? 'Uploading…' : 'Submit Recording'}
              </button>
            )}
          </div>
        )}

        {/* Quiz */}
        {taskType === 'quiz' && hw.questions?.length > 0 && (
          <div className={styles.form}>
            <label className={styles.label}>Answer all questions</label>
            {hw.questions.map((q, qi) => (
              <div key={q.id} className={`eq-card ${styles.questionCard}`}>
                <div className={styles.questionText}>Q{qi + 1}: {q.text}</div>
                <div className={styles.optionList}>
                  {q.options.map((opt, oi) => (
                    <label key={oi} className={`${styles.optionLabel} ${quizAnswers[q.id] === oi ? styles.optionSelected : ''}`}>
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={quizAnswers[q.id] === oi}
                        onChange={() => setQuizAnswer(q.id, oi)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button className="eq-btn" disabled={submitting || !quizComplete} onClick={handleSubmit}>
              {submitting ? 'Submitting…' : `Submit Quiz (${Object.keys(quizAnswers).length}/${hw.questions.length} answered)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
