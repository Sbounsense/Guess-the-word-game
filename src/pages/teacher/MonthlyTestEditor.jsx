import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './MonthlyTestEditor.module.css'

const Q_TYPES = [
  { value: 'multiple_choice', label: 'Multiple Choice', icon: '✅' },
  { value: 'gap_fill',        label: 'Gap Fill',        icon: '📝' },
  { value: 'true_false',      label: 'True / False',    icon: '⚖️' },
]

function blankQuestion(type) {
  if (type === 'multiple_choice') return { id: genId('q'), type, text: '', options: ['', '', '', ''], correct: 0 }
  if (type === 'gap_fill')        return { id: genId('q'), type, text: '', answer: '' }
  return { id: genId('q'), type: 'true_false', text: '', correct: true }
}

function blankSection() {
  return { id: genId('mts'), title: '', questions: [] }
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

export default function MonthlyTestEditor() {
  const { currentUser } = useAuth()
  const { saveMonthlyTest, getMonthlyTests, getUsers, getGroups } = useData()
  const { testId } = useParams()
  const navigate = useNavigate()

  const existing = testId ? getMonthlyTests().find(t => t.id === testId) : null

  const [title, setTitle]       = useState(existing?.title || '')
  const [description, setDesc]  = useState(existing?.description || '')
  const [timeMins, setTimeMins] = useState(existing ? Math.round(existing.time_limit / 60) : 60)
  const [status, setStatus]     = useState(existing?.status || 'open')
  const [sections, setSections] = useState(existing?.sections || [])
  const [assignedTo, setAssignedTo] = useState(existing?.assigned_to || [])
  const [groupIds, setGroupIds] = useState(existing?.group_ids || [])
  const [sectionAddTypes, setSectionAddTypes] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving]     = useState(false)
  const [importErrors, setImportErrors] = useState({})

  const students = getUsers().filter(u => u.role === 'student' && u.active !== false)
  const groups   = getGroups()

  const toggleStudent = id => setAssignedTo(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])
  const toggleGroup   = id => setGroupIds(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id])

  const addSection = () => setSections(prev => [...prev, blankSection()])
  const removeSection = id => setSections(prev => prev.filter(s => s.id !== id))
  const updateSectionTitle = (id, val) => setSections(prev => prev.map(s => s.id === id ? { ...s, title: val } : s))

  const addQuestion = (sectionId) => {
    const type = sectionAddTypes[sectionId] || 'multiple_choice'
    setSections(prev => prev.map(s => s.id === sectionId
      ? { ...s, questions: [...s.questions, blankQuestion(type)] }
      : s
    ))
  }
  const removeQuestion = (sectionId, qi) => setSections(prev => prev.map(s => s.id === sectionId
    ? { ...s, questions: s.questions.filter((_, i) => i !== qi) }
    : s
  ))
  const updateQuestion = (sectionId, qi, field, val) => setSections(prev => prev.map(s => s.id === sectionId
    ? { ...s, questions: s.questions.map((q, i) => i === qi ? { ...q, [field]: val } : q) }
    : s
  ))
  const updateOption = (sectionId, qi, oi, val) => setSections(prev => prev.map(s => s.id === sectionId
    ? { ...s, questions: s.questions.map((q, i) => i === qi ? { ...q, options: q.options.map((o, j) => j === oi ? val : o) } : q) }
    : s
  ))

  const handleImport = (sectionId, e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const { questions: parsed, badLines } = parseQuestionsFile(ev.target.result)
      if (parsed.length > 0) {
        setSections(prev => prev.map(s => s.id === sectionId ? { ...s, questions: [...s.questions, ...parsed] } : s))
      }
      setImportErrors(prev => ({
        ...prev,
        [sectionId]: parsed.length === 0
          ? 'No valid questions found. Format: mc|question|opt A|opt B|opt C|opt D|correctIndex (0-3), gap|question|answer, or tf|question|true/false — one per line.'
          : badLines.length > 0
            ? `Imported ${parsed.length} question${parsed.length !== 1 ? 's' : ''}. Skipped invalid line${badLines.length !== 1 ? 's' : ''}: ${badLines.join(', ')}.`
            : '',
      }))
      e.target.value = ''
    }
    reader.readAsText(file)
  }

  const totalQuestions = sections.reduce((sum, s) => sum + s.questions.length, 0)

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')
    if (sections.length === 0) { setFormError('Add at least one section before saving.'); return }
    if (totalQuestions === 0)  { setFormError('Add at least one question before saving.'); return }
    setSaving(true)
    await saveMonthlyTest({
      id: existing?.id || genId('mt'),
      title,
      description: description || null,
      sections,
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
      <h1 className="page-title">{existing ? 'Edit Monthly Test' : 'New Monthly Test'}</h1>

      <form onSubmit={handleSave}>
        {formError && (
          <div style={{ color:'var(--error,#f44)', background:'rgba(255,68,68,.08)', border:'1px solid rgba(255,68,68,.25)', borderRadius:8, padding:'10px 14px', marginBottom:16, fontSize:'0.88rem' }}>
            {formError}
          </div>
        )}

        <Card style={{ marginBottom: 20 }}>
          <div className={styles.field}>
            <label className={styles.label}>Title</label>
            <input className={styles.input} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. May Monthly Assessment" required />
          </div>
          <div className={styles.field} style={{ marginTop: 14 }}>
            <label className={styles.label}>Description (optional)</label>
            <textarea className={styles.textarea} value={description} onChange={e => setDesc(e.target.value)} placeholder="Instructions for students…" rows={2} />
          </div>
          <div className={styles.row} style={{ marginTop: 14 }}>
            <div className={styles.field}>
              <label className={styles.label}>Time limit (minutes)</label>
              <input className={styles.input} type="number" min={5} max={180} value={timeMins} onChange={e => setTimeMins(Number(e.target.value))} />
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

        <div className="flex-between" style={{ marginBottom: 12 }}>
          <h2 className={styles.sectionTitle} style={{ margin: 0 }}>
            Sections ({sections.length}) · {totalQuestions} questions total
          </h2>
          <Button type="button" variant="secondary" size="sm" onClick={addSection}>+ Add Section</Button>
        </div>

        {sections.length === 0 && (
          <div className={styles.emptyQ} style={{ marginBottom: 20 }}>
            No sections yet. Sections group questions by topic — e.g. "Biology 9", "Biology 8".
          </div>
        )}

        {sections.map((section, si) => (
          <Card key={section.id} style={{ marginBottom: 16 }}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionNum}>Section {si + 1}</span>
              <input
                className={styles.sectionTitleInput}
                value={section.title}
                onChange={e => updateSectionTitle(section.id, e.target.value)}
                placeholder="Section title, e.g. Biology 9"
              />
              <button type="button" className={styles.removeSectionBtn} onClick={() => removeSection(section.id)}>Remove</button>
            </div>

            {section.questions.map((q, qi) => {
              const qMeta = Q_TYPES.find(t => t.value === q.type)
              return (
                <div key={q.id} className={styles.qCard}>
                  <div className={styles.qHeader}>
                    <span className={styles.qLabel}>{qMeta?.icon} Q{qi + 1} · {qMeta?.label}</span>
                    <button type="button" className={styles.removeBtn} onClick={() => removeQuestion(section.id, qi)}>✕</button>
                  </div>

                  <input
                    className={styles.input}
                    value={q.text}
                    onChange={e => updateQuestion(section.id, qi, 'text', e.target.value)}
                    placeholder={q.type === 'gap_fill' ? 'e.g. The cat ___ on the mat' : 'Question text…'}
                    style={{ marginBottom: 10 }}
                  />

                  {q.type === 'multiple_choice' && q.options.map((opt, oi) => (
                    <div key={oi} className={styles.optRow}>
                      <input type="radio" name={`${section.id}-q${qi}-correct`} checked={q.correct === oi} onChange={() => updateQuestion(section.id, qi, 'correct', oi)} title="Mark as correct" />
                      <input className={styles.input} value={opt} onChange={e => updateOption(section.id, qi, oi, e.target.value)} placeholder={`Option ${oi + 1}`} style={{ flex: 1 }} />
                      {q.correct === oi && <span className={styles.correctBadge}><Icon name="check" size={13} /></span>}
                    </div>
                  ))}

                  {q.type === 'gap_fill' && (
                    <div className={styles.field}>
                      <label className={styles.label}>Correct answer</label>
                      <input className={styles.input} value={q.answer} onChange={e => updateQuestion(section.id, qi, 'answer', e.target.value)} placeholder="The word that fills the blank" style={{ maxWidth: 280 }} />
                    </div>
                  )}

                  {q.type === 'true_false' && (
                    <div className={styles.tfRow}>
                      <label className={styles.tfOpt}>
                        <input type="radio" checked={q.correct === true} onChange={() => updateQuestion(section.id, qi, 'correct', true)} />
                        <span>True</span>
                      </label>
                      <label className={styles.tfOpt}>
                        <input type="radio" checked={q.correct === false} onChange={() => updateQuestion(section.id, qi, 'correct', false)} />
                        <span>False</span>
                      </label>
                      <span style={{ fontSize: '0.78rem', color: 'var(--outline)', marginLeft: 6 }}>← mark correct answer</span>
                    </div>
                  )}
                </div>
              )
            })}

            <div className={styles.addQRow}>
              <select
                className={styles.selectSm}
                value={sectionAddTypes[section.id] || 'multiple_choice'}
                onChange={e => setSectionAddTypes(prev => ({ ...prev, [section.id]: e.target.value }))}
              >
                {Q_TYPES.map(t => <option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
              </select>
              <Button type="button" variant="secondary" size="sm" onClick={() => addQuestion(section.id)}>+ Add Question</Button>
            </div>

            <div className={styles.importRow}>
              <label className={styles.importBtn} htmlFor={`qImport-${section.id}`}>
                📤 Import Questions
                <input id={`qImport-${section.id}`} type="file" accept=".txt,.csv,text/plain,text/csv" style={{ display: 'none' }} onChange={e => handleImport(section.id, e)} />
              </label>
              <span className={styles.importHint}>mc|question|opt A|opt B|opt C|opt D|correctIndex · gap|question|answer · tf|question|true/false</span>
            </div>
            {importErrors[section.id] && <p className={styles.importError}>{importErrors[section.id]}</p>}
          </Card>
        ))}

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
          {saving ? 'Saving…' : existing ? 'Save Monthly Test' : 'Create Monthly Test'}
        </Button>
      </form>
    </div>
  )
}
