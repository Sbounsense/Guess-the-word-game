import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import styles from './DeckEditor.module.css'

export default function DeckEditor() {
  const { deckId } = useParams()
  const { currentUser } = useAuth()
  const { getDeck, saveDeck, deleteDeck, getSubjects } = useData()
  const navigate = useNavigate()

  const isNew = !deckId || deckId === 'new'
  const existing = isNew ? null : getDeck(deckId)

  const [title, setTitle] = useState(existing?.title || '')
  const [subjectId, setSubjectId] = useState(existing?.subjectId || '')
  const [language, setLanguage] = useState(existing?.language || 'en')
  const [cards, setCards] = useState(existing?.cards || [{ id: genId('c'), term: '', definition: '' }])
  const [formError, setFormError] = useState('')
  const [importError, setImportError] = useState('')

  const subjects = getSubjects()

  const parseCSV = (text) => {
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        // Handle quoted fields
        const match = line.match(/^"([^"]*)"[,\t]"([^"]*)"$/) ||
                      line.match(/^"([^"]*)"[,\t](.+)$/) ||
                      line.match(/^([^,\t]+)[,\t](.+)$/)
        if (!match) return null
        return { term: match[1].trim(), definition: match[2].trim() }
      })
      .filter(r => r && r.term && r.definition)
  }

  const handleCSVImport = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.endsWith('.csv') && file.type !== 'text/csv') {
      setImportError('Please upload a .csv file')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      const parsed = parseCSV(ev.target.result)
      if (parsed.length === 0) {
        setImportError('No valid rows found. Format: term,definition (one per line)')
        return
      }
      const newCards = parsed.map(r => ({
        id: genId('c'),
        term: r.term,
        definition: r.definition,
      }))
      setCards(prev => [...prev, ...newCards])
      setImportError('')
      e.target.value = '' // reset input
    }
    reader.readAsText(file)
  }

  const addCard = () => setCards(cs => [...cs, { id: genId('c'), term: '', definition: '' }])
  const updateCard = (idx, field, value) => setCards(cs => cs.map((c, i) => i === idx ? { ...c, [field]: value } : c))
  const removeCard = (idx) => setCards(cs => cs.filter((_, i) => i !== idx))

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')
    const validCards = cards.filter(c => c.term.trim() && c.definition.trim())
    if (validCards.length === 0) {
      setFormError('Add at least one card with both a term and a definition before saving.')
      return
    }
    const deck = {
      id: existing?.id || genId('deck'),
      title: title.trim().slice(0, 200),
      subjectId: subjectId || null,
      language,
      // Preserve the original owner on edits — never let a different teacher overwrite ownership
      createdBy: existing?.createdBy || currentUser.id,
      cards: validCards,
    }
    await saveDeck(deck)
    navigate('/teacher')
  }

  const handleDelete = async () => {
    if (window.confirm('Delete this deck?')) {
      await deleteDeck(deckId)
      navigate('/teacher')
    }
  }

  return (
    <div className="page">
      <button className={styles.back} onClick={() => navigate('/teacher')}>← Back</button>
      <h1 className="page-title">{isNew ? 'New Deck' : 'Edit Deck'}</h1>

      <form onSubmit={handleSave}>
        <Card style={{ marginBottom: 20 }}>
          <div className={styles.fieldGroup}>
            <div className={styles.field}>
              <label className={styles.label}>Deck title</label>
              <input className={styles.input} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Animals in English" required />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Subject</label>
              <select className={styles.select} value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                <option value="">— General —</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Language</label>
              <select className={styles.select} value={language} onChange={e => setLanguage(e.target.value)}>
                <option value="en">English (Latin alphabet)</option>
                <option value="ru">Russian (Cyrillic alphabet)</option>
              </select>
            </div>
          </div>
        </Card>

        {formError && (
          <div style={{ color: 'var(--error, #f44)', background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: '0.88rem' }}>
            {formError}
          </div>
        )}

        <div className="flex-between" style={{ marginBottom: 12 }}>
          <h2 className="section-title" style={{ marginBottom: 0 }}>Cards ({cards.length})</h2>
          <Button type="button" variant="secondary" size="sm" onClick={addCard}>+ Add Card</Button>
        </div>

        <div className={styles.importRow}>
          <label className={styles.importBtn} htmlFor="csvImport">
            📤 Import CSV
            <input
              id="csvImport"
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={handleCSVImport}
            />
          </label>
          <span className={styles.importHint}>Format: term, definition (one per line)</span>
        </div>
        {importError && <p className={styles.importError}>{importError}</p>}

        <div className={styles.cardList}>
          {cards.map((card, i) => (
            <Card key={card.id} className={styles.cardRow}>
              <div className={styles.cardNum}>{i + 1}</div>
              <div className={styles.cardFields}>
                <input
                  className={styles.cardInput}
                  placeholder="Term"
                  value={card.term}
                  onChange={e => updateCard(i, 'term', e.target.value)}
                />
                <input
                  className={styles.cardInput}
                  placeholder="Definition"
                  value={card.definition}
                  onChange={e => updateCard(i, 'definition', e.target.value)}
                />
              </div>
              <button type="button" className={styles.removeBtn} onClick={() => removeCard(i)}>✕</button>
            </Card>
          ))}
        </div>

        <div className={styles.formActions}>
          <Button type="submit" variant="primary">Save Deck</Button>
          {!isNew && <Button type="button" variant="danger" onClick={handleDelete}>Delete</Button>}
        </div>
      </form>
    </div>
  )
}
