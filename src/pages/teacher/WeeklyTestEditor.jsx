import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './WeeklyTestEditor.module.css'

const Q_TYPES = [
  { value: 'multiple_choice', label: 'Multiple Choice', icon: '✅', desc: '4 options, one correct answer' },
  { value: 'gap_fill',        label: 'Gap Fill',        icon: '📝', desc: 'Fill in the blank' },
  { value: 'true_false',      label: 'True / False',    icon: '⚖️',  desc: 'Student picks True or False' },
]

function blankQuestion(type) {
  if (type === 'multiple_choice') return { id: genId('q'), type, text: '', options: ['', '', '', ''], correct: 0 }
  if (type === 'gap_fill')        return { id: genId('q'), type, text: '', answer: '' }
  return { id: genId('q'), type: 'true_false', text: '', correct: true }
}

// One question per line, pipe-delimited:
//   mc|Question text|Option A|Option B|Option C|Option D|<correct index 0-3>
//   gap|Question text with ___ for the blank|<answer>
//   tf|Question text|true (or false)
function parseQuestionsFile(text) {
  const questions = []
  const badLines = []
  text.split('\n').map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const parts = line.split('|').map(p => p.trim())
    const rawType = (parts[0] || '').toLowerCase()
    if (rawType === 'mc' || rawType === 'multiple_choice') {
      const [, qtext, o1, o2, o3, o4, correct] = parts
      const ci = Number(correct)
      if (!qtext || !o1 || !o2 || !o3 || !o4 || Number.isNaN(ci) || ci < 0 || ci > 3) { badLines.push(i + 1); return }
      questions.push({ id: genId('q'), type: 'multiple_choice', text: qtext, options: [o1, o2, o3, o4], correct: ci })
    } else if (rawType === 'gap' || rawType === 'gap_fill') {
      const [, qtext, answer] = parts
      if (!qtext || !answer) { badLines.push(i + 1); return }
      questions.push({ id: genId('q'), type: 'gap_fill', text: qtext, answer })
    } else if (rawType === 'tf' || rawType === 'true_false') {
      const [, qtext, correct] = parts
      const cv = (correct || '').toLowerCase()
      if (!qtext || (cv !== 'true' && cv !== 'false')) { badLines.push(i + 1); return }
      questions.push({ id: genId('q'), type: 'true_false', text: qtext, correct: cv === 'true' })
    } else {
      badLines.push(i + 1)
    }
  })
  return { questions, badLines }
}

export default function WeeklyTestEditor() {
  const { currentUser } = useAuth()
  const { saveWeeklyTest, getWeeklyTests, getUsers, getGroups } = useData()
  const { testId } = useParams()
  const navigate = useNavigate()

  const existing = testId ? getWeeklyTests().find(t => t.id === testId) : null

  const [title, setTitle]         = useState(existing?.title || '')
  const [description, setDesc]    = useState(existing?.description || '')
  const [timeMins, setTimeMins]   = useState(existing ? Math.round(existing.time_limit / 60) : 10)
  const [status, setStatus]       = useState(existing?.status || 'open')
  const [questions, setQuestions] = useState(existing?.questions || [])
  const [assignedTo, setAssignedTo] = useState(existing?.assigned_to || [])
  const [groupIds, setGroupIds]   = useState(existing?.group_ids || [])
  const [addType, setAddType]     = useState('multiple_choice')
  const [formError, setFormError] = useState('')
  const [saving, setSaving]       = useState(false)
  const [importError, setImportError] = useState('')

  const students = getUsers().filter(u => u.role === 'student' && u.active !== false)
  const groups   = getGroups()

  const toggleStudent = id => setAssignedTo(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])
  const toggleGroup   = id => setGroupIds(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id])
  const addQuestion   = () => setQuestions(prev => [...prev, blankQuestion(addType)])
  const removeQ       = idx => setQuestions(prev => prev.filter((_, i) => i !== idx))
  const updateQ       = (idx, field, val) => setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: val } : q))
  const updateOpt     = (qi, oi, val) => setQuestions(prev => prev.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? val : o) } : q))

  const handleImport = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const { questions: parsed, badLines } = parseQuestionsFile(ev.target.result)
      if (parsed.length > 0) setQuestions(prev => [...prev, ...parsed])
      setImportError(
        parsed.length === 0
          ? 'No valid questions found. Format: mc|question|opt A|opt B|opt C|opt D|correctIndex (0-3), gap|question|answer, or tf|question|true/false — one per line.'
          : badLines.length > 0
            ? `Imported ${parsed.length} question${parsed.length !== 1 ? 's' : ''}. Skipped invalid line${badLines.length !== 1 ? 's' : ''}: ${badLines.join(', ')}.`
            : ''
      )
      e.target.value = ''
    }
    reader.readAsText(file)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')
    if (questions.length === 0) { setFormError('Add at least one question before saving.'); return }
    setSaving(true)
    await saveWeeklyTest({
      id: existing?.id || genId('wt'),
      title,
      description: description || null,
      questions,
      time_limit: timeMins * 60,
      status,
      assigned_to: assignedTo,
      group_ids: groupIds,
      created_by: currentUser.id,
    })
    setSaving(false)
    navigate('/teacher')
  }

  return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Back</button>
      <h1 className="page-title">{existing ? 'Edit Weekly Test' : 'New Weekly Test'}</h1>

      <form onSubmit={handleSave}>
        {formError && (
          <div style={{ color:'var(--error,#f44)', background:'rgba(255,68,68,.08)', border:'1px solid rgba(255,68,68,.25)', borderRadius:8, padding:'10px 14px', marginBottom:16, fontSize:'0.88rem' }}>
            {formError}
          </div>
        )}

        <Card style={{ marginBottom: 20 }}>
          <div className={styles.field}>
            <label className={styles.label}>Title</label>
            <input className={styles.input} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Week 3 Vocabulary Test" required />
          </div>
          <div className={styles.field} style={{ marginTop: 14 }}>
            <label className={styles.label}>Description (optional)</label>
            <textarea className={styles.textarea} value={description} onChange={e => setDesc(e.target.value)} placeholder="Instructions for students…" rows={2} />
          </div>
          <div className={styles.row} style={{ marginTop: 14 }}>
            <div className={styles.field}>
              <label className={styles.label}>Time limit (minutes)</label>
              <input className={styles.input} type="number" min={1} max={60} value={timeMins} onChange={e => setTimeMins(Number(e.target.value))} />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Status</label>
              <select className={styles.select} value={status} onChange={e => setStatus(e.target.value)}>
                <option value="open">🟢 Open — students can join</option>
                <option value="closed">🔴 Closed</option>
              </select>
            </div>
          </div>
        </Card>

        <Card style={{ marginBottom: 20 }}>
          <div className="flex-between" style={{ marginBottom: 14 }}>
            <h3 className={styles.sectionTitle} style={{ margin: 0 }}>Questions ({questions.length})</h3>
            <div className={styles.addRow}>
              <select className={styles.selectSm} value={addType} onChange={e => setAddType(e.target.value)}>
                {Q_TYPES.map(t => <option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
              </select>
              <Button type="button" variant="secondary" size="sm" onClick={addQuestion}>+ Add</Button>
            </div>
          </div>

          <div className={styles.importRow}>
            <label className={styles.importBtn} htmlFor="qImport">
              📤 Import Questions
              <input id="qImport" type="file" accept=".txt,.csv,text/plain,text/csv" style={{ display: 'none' }} onChange={handleImport} />
            </label>
            <span className={styles.importHint}>One per line: mc|question|opt A|opt B|opt C|opt D|correctIndex · gap|question|answer · tf|question|true/false</span>
          </div>
          {importError && <p className={styles.importError}>{importError}</p>}

          {questions.length === 0 && (
            <div className={styles.emptyQ}>
              <p>No questions yet. Use the type picker above to add your first question.</p>
            </div>
          )}

          {questions.map((q, qi) => {
            const qMeta = Q_TYPES.find(t => t.value === q.type)
            return (
              <div key={q.id} className={styles.qCard}>
                <div className={styles.qHeader}>
                  <span className={styles.qLabel}>{qMeta?.icon} Q{qi + 1} &middot; {qMeta?.label}</span>
                  <button type="button" className={styles.removeBtn} onClick={() => removeQ(qi)}>✕</button>
                </div>

                <input
                  className={styles.input}
                  value={q.text}
                  onChange={e => updateQ(qi, 'text', e.target.value)}
                  placeholder={q.type === 'gap_fill' ? 'e.g. The cat ___ on the mat (use ___ for the blank)' : 'Question text…'}
                  style={{ marginBottom: 10 }}
                />

                {q.type === 'multiple_choice' && q.options.map((opt, oi) => (
                  <div key={oi} className={styles.optRow}>
                    <input type="radio" name={`correct-${qi}`} checked={q.correct === oi} onChange={() => updateQ(qi, 'correct', oi)} title="Mark as correct" />
                    <input className={styles.input} value={opt} onChange={e => updateOpt(qi, oi, e.target.value)} placeholder={`Option ${oi + 1}`} style={{ flex: 1 }} />
                    {q.correct === oi && <span className={styles.correctBadge}><Icon name="check" size={13} style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 3 }} /> Correct</span>}
                  </div>
                ))}

                {q.type === 'gap_fill' && (
                  <div className={styles.field}>
                    <label className={styles.label}>Correct answer</label>
                    <input className={styles.input} value={q.answer} onChange={e => updateQ(qi, 'answer', e.target.value)} placeholder="The word that fills the blank" style={{ maxWidth: 280 }} />
                  </div>
                )}

                {q.type === 'true_false' && (
                  <div className={styles.tfRow}>
                    <label className={styles.tfOpt}>
                      <input type="radio" checked={q.correct === true} onChange={() => updateQ(qi, 'correct', true)} />
                      <span>True</span>
                    </label>
                    <label className={styles.tfOpt}>
                      <input type="radio" checked={q.correct === false} onChange={() => updateQ(qi, 'correct', false)} />
                      <span>False</span>
                    </label>
                    <span style={{ fontSize: '0.78rem', color: 'var(--outline)', marginLeft: 6 }}>← mark correct answer</span>
                  </div>
                )}
              </div>
            )
          })}
        </Card>

        <Card style={{ marginBottom: 20 }}>
          <h3 className={styles.sectionTitle}>Assign to Groups</h3>
          {groups.length === 0 ? (
            <p style={{ color:'var(--outline)', fontSize:'0.88rem' }}>No groups yet. Ask an admin to create groups.</p>
          ) : (
            <div className={styles.chipList}>
              {groups.map(g => (
                <label key={g.id} className={styles.chk}>
                  <input type="checkbox" checked={groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} />
                  <span>👥</span>
                  <span>{g.name}</span>
                  <span style={{ color:'var(--outline)', fontSize:'0.78rem' }}>({(g.student_ids||[]).length})</span>
                </label>
              ))}
            </div>
          )}
        </Card>

        <Card style={{ marginBottom: 20 }}>
          <h3 className={styles.sectionTitle}>Assign to Individual Students</h3>
          <div className={styles.chipList}>
            {students.length === 0 && <span style={{ color:'var(--outline)', fontSize:'0.85rem' }}>No students yet.</span>}
            {students.map(s => (
              <label key={s.id} className={styles.chk}>
                <input type="checkbox" checked={assignedTo.includes(s.id)} onChange={() => toggleStudent(s.id)} />
                <span className={styles.sAvatar} style={{ background: s.avatarColor }}>{(s.name||'?')[0]}</span>
                {s.name}
              </label>
            ))}
          </div>
        </Card>

        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving…' : existing ? 'Save Test' : 'Create Test'}
        </Button>
      </form>
    </div>
  )
}
