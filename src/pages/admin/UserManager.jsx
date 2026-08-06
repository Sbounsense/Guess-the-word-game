import { useData } from '../../context/DataContext.jsx'
import styles from './UserManager.module.css'

export default function UserManager() {
  const { getUsers, deactivateUser } = useData()
  const users = getUsers()

  return (
    <div className="page">
      <div className="flex-between" style={{ marginBottom: 8 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>User Management</h1>
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 20 }}>
        New users register via the <strong>Create Account</strong> tab on the login page.
      </p>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th>Name</th><th>Role</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>
                  <div className={styles.nameCell}>
                    <span className={styles.avatar} style={{ background: u.avatarColor }}>{u.name[0]}</span>
                    {u.name}
                  </div>
                </td>
                <td><span className={`badge-chip chip-${u.role}`}>{u.role}</span></td>
                <td>
                  <span className={u.active !== false ? styles.active : styles.inactive}>
                    {u.active !== false ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  {u.active !== false && u.role !== 'admin' && (
                    <button className={styles.deactivate} onClick={() => {
                      if (window.confirm(`Deactivate ${u.name}?`)) deactivateUser(u.id)
                    }}>Deactivate</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
