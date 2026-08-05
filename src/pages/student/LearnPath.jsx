import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useData } from '../../context/DataContext.jsx'

export default function LearnPath() {
  const { currentUser } = useAuth()
  const { getModules, getLessons, getCompletions } = useData()
  const navigate = useNavigate()

  const completions = getCompletions(currentUser.id)
  const doneIds = new Set(completions.map(c => c.lessonId))

  const myModules = getModules()
    .filter(m => m.assignedTo?.includes(currentUser.id))
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''))

  const nodes = []
  myModules.forEach(mod => {
    const lessons = (mod.lessonIds || [])
      .map(id => getLessons().find(l => l.id === id))
      .filter(Boolean)
      .sort((a, b) => a.order - b.order)
    lessons.forEach(lesson => nodes.push({ lesson, moduleId: mod.id }))
  })

  const firstIncompleteIdx = nodes.findIndex(n => !doneIds.has(n.lesson.id))

  return (
    <div className="page">
      <h1 className="page-title">Learn Path</h1>

      {nodes.length === 0 ? (
        <div className="empty-state">
          <p>No lessons assigned yet. Check back soon!</p>
        </div>
      ) : (
        <div className="eq-path">
          {nodes.map((n, i) => {
            const done = doneIds.has(n.lesson.id)
            const isCurrent = !done && i === firstIncompleteIdx
            const prevDone = i === 0 || doneIds.has(nodes[i - 1].lesson.id)
            const offset = i % 2 === 0 ? -44 : 44

            return (
              <div key={n.lesson.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {i > 0 && (
                  <div className={`eq-path-connector ${prevDone ? 'eq-path-connector-done' : ''}`} />
                )}
                <div className="eq-path-node-wrap">
                  <button
                    className={`eq-path-node ${done ? 'eq-path-done' : isCurrent ? 'eq-path-current' : ''}`}
                    style={{ transform: `translateX(${offset}px)` }}
                    onClick={() => navigate(`/modules/${n.moduleId}/lessons/${n.lesson.id}`)}
                  >
                    {done ? '✓' : i + 1}
                  </button>
                </div>
                <div className="eq-path-label" style={{ transform: `translateX(${offset}px)` }}>
                  {n.lesson.title}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
