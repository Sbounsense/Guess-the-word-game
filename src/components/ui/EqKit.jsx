// Shared building blocks for the playful "eq" student theme (see src/styles/eq.css).

export function ProgressRing({ progress = 0, value, sublabel, size = 92, stroke = 8 }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(100, Math.max(0, progress))
  const offset = c * (1 - pct / 100)

  return (
    <div className="eq-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle className="eq-ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="eq-ring-fill"
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="eq-ring-label">
        <strong>{value}</strong>
        {sublabel && <span>{sublabel}</span>}
      </div>
    </div>
  )
}

// progress: array of { sessionDate: 'YYYY-MM-DD', ... } — one entry per study session.
export function HeatmapCalendar({ progress = [], weeks = 12 }) {
  const countByDate = {}
  progress.forEach(p => {
    if (!p.sessionDate) return
    countByDate[p.sessionDate] = (countByDate[p.sessionDate] || 0) + 1
  })

  const totalDays = weeks * 7
  const today = new Date()
  const cells = []
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const count = countByDate[key] || 0
    const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4
    cells.push({ key, level })
  }

  return (
    <div>
      <div className="eq-heatmap">
        {cells.map(cell => (
          <div key={cell.key} className="eq-heatmap-cell" data-level={cell.level} title={cell.key} />
        ))}
      </div>
      <div className="eq-heatmap-legend">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map(l => (
          <div key={l} className="eq-heatmap-cell" data-level={l} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
