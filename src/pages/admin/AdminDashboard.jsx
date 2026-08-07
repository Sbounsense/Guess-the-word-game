import { useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import Card from '../../components/ui/Card.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './AdminDashboard.module.css'

export default function AdminDashboard() {
  const { getUsers, getModules, getDecks, getSubjects, getGroups } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const users = getUsers()
  const students = users.filter(u => u.role === 'student')
  const teachers = users.filter(u => u.role === 'teacher')
  const modules = getModules()
  const decks = getDecks()
  const subjects = getSubjects()
  const groups = getGroups()

  return (
    <div className="page">
      <h1 className="page-title">{t('admin.dashboard')}</h1>
      <p className={styles.sub}>{t('admin.sub')}</p>

      <div className="grid-3" style={{ marginBottom: 32 }}>
        {[
          { labelKey: 'admin.students', val: students.length, icon: '🧑‍🎓' },
          { labelKey: 'admin.teachers', val: teachers.length, icon: '🧑‍🏫' },
          { labelKey: 'admin.groups', val: groups.length, icon: '👥' },
          { labelKey: 'admin.modules', val: modules.length, icon: '📦' },
          { labelKey: 'admin.decks', val: decks.length, icon: '🃏' },
          { labelKey: 'admin.subjects', val: subjects.length, icon: 'book' },
        ].map(s => (
          <Card key={s.labelKey}>
            <div className={styles.statIcon}><Icon name={s.icon} size={22} /></div>
            <div className={styles.statVal}>{s.val}</div>
            <div className={styles.statLabel}>{t(s.labelKey)}</div>
          </Card>
        ))}
      </div>

      <div className={styles.actions}>
        <Button variant="primary" onClick={() => navigate('/admin/groups')}>{t('admin.manageGroups')}</Button>
        <Button variant="primary" onClick={() => navigate('/admin/users')}>{t('admin.manageUsers')}</Button>
        <Button variant="secondary" onClick={() => navigate('/admin/subjects')}>{t('admin.manageSubjects')}</Button>
        <Button variant="secondary" onClick={() => navigate('/admin/reports')}>{t('admin.viewReports')}</Button>
      </div>
    </div>
  )
}
