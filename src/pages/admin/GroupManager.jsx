import { useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'
import { genId } from '../../utils/id.js'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Modal from '../../components/ui/Modal.jsx'
import styles from './GroupManager.module.css'

export default function GroupManager() {
  const { currentUser } = useAuth()
  const { getGroups, getUsers, saveGroup, deleteGroup } = useData()

  const [showModal, setShowModal] = useState(false)
  const [editingGroup, setEditingGroup] = useState(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedStudents, setSelectedStudents] = useState([])
  const [saving, setSaving] = useState(false)

  const groups = getGroups()
  const students = getUsers().filter(u => u.role === 'student' && u.active !== false)

  const openNew = () => {
    setEditingGroup(null)
    setName('')
    setDescription('')
    setSelectedStudents([])
    setShowModal(true)
  }

  const openEdit = (g) => {
    setEditingGroup(g)
    setName(g.name)
    setDescription(g.description || '')
    setSelectedStudents(g.student_ids || [])
    setShowModal(true)
  }

  const toggleStudent = (id) =>
    setSelectedStudents(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    await saveGroup({
      id: editingGroup?.id || genId('grp'),
      name,
      description,
      created_by: currentUser.id,
      student_ids: selectedStudents,
    })
    setSaving(false)
    setShowModal(false)
  }

  const handleDelete = async (g) => {
    if (!window.confirm(`Delete group "${g.name}"?`)) return
    await deleteGroup(g.id)
  }

  return (
    <div className="page">
      <div className="flex-between" style={{ marginBottom: 8 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Student Groups</h1>
        <Button variant="primary" size="sm" onClick={openNew}>+ New Group</Button>
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 24 }}>
        Groups let teachers assign homework and modules to multiple students at once.
      </p>

      {groups.length === 0 ? (
        <div className="empty-state"><p>No groups yet. Create a group to organise your students.</p></div>
      ) : (
        <div className="grid-2">
          {groups.map(g => {
            const members = students.filter(s => (g.student_ids || []).includes(s.id))
            return (
              <Card key={g.id} className={styles.groupCard}>
                <div className={styles.groupHeader}>
                  <div className={styles.groupIcon}>👥</div>
                  <div className={styles.groupInfo}>
                    <div className={styles.groupName}>{g.name}</div>
                    {g.description && <div className={styles.groupDesc}>{g.description}</div>}
                  </div>
                  <div className={styles.groupActions}>
                    <button className={styles.editBtn} onClick={() => openEdit(g)}>Edit</button>
                    <button className={styles.deleteBtn} onClick={() => handleDelete(g)}>Delete</button>
                  </div>
                </div>

                <div className={styles.memberCount}>{members.length} student{members.length !== 1 ? 's' : ''}</div>

                {members.length > 0 && (
                  <div className={styles.memberList}>
                    {members.map(s => (
                      <div key={s.id} className={styles.member}>
                        <span className={styles.avatar} style={{ background: s.avatarColor }}>{s.name[0]}</span>
                        <span className={styles.memberName}>{s.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {showModal && (
        <Modal onClose={() => setShowModal(false)} title={editingGroup ? 'Edit Group' : 'New Group'}>
          <form onSubmit={handleSave} className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label}>Group name</label>
              <input
                className={styles.input}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Monday Class, Group A"
                required
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Description (optional)</label>
              <input
                className={styles.input}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Intermediate English, Tuesdays 4pm"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Students ({selectedStudents.length} selected)</label>
              <div className={styles.studentList}>
                {students.length === 0 && (
                  <p className={styles.noStudents}>No students registered yet.</p>
                )}
                {students.map(s => (
                  <label key={s.id} className={styles.studentChk}>
                    <input
                      type="checkbox"
                      checked={selectedStudents.includes(s.id)}
                      onChange={() => toggleStudent(s.id)}
                    />
                    <span className={styles.sAvatar} style={{ background: s.avatarColor }}>{s.name[0]}</span>
                    <span>{s.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving…' : editingGroup ? 'Save Changes' : 'Create Group'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
