export const LEVELS = [
  { level: 1, label: 'Beginner',  xp: 0 },
  { level: 2, label: 'Explorer',  xp: 100 },
  { level: 3, label: 'Scholar',   xp: 250 },
  { level: 4, label: 'Expert',    xp: 500 },
  { level: 5, label: 'Master',    xp: 850 },
  { level: 6, label: 'Champion',  xp: 1300 },
  { level: 7, label: 'Legend',    xp: 1900 },
  { level: 8, label: 'Sage',      xp: 2650 },
  { level: 9, label: 'Luminary',  xp: 3600 },
  { level: 10, label: 'Grandmaster', xp: 5000 },
]

export function calcLevel(totalXP) {
  let current = LEVELS[0]
  for (const lvl of LEVELS) {
    if (totalXP >= lvl.xp) current = lvl
    else break
  }
  const nextLvl = LEVELS.find(l => l.xp > totalXP)
  const nextXP = nextLvl ? nextLvl.xp : current.xp + 2000
  const prevXP = current.xp
  const progress = nextLvl
    ? Math.round(((totalXP - prevXP) / (nextXP - prevXP)) * 100)
    : 100
  return { ...current, nextXP, progress }
}

export function calcSessionXP(correct, total, isFirstSession = false) {
  // Guard against negative or non-numeric inputs
  const safeCorrect = Math.max(0, correct || 0)
  const safeTotal   = Math.max(0, total   || 0)

  let xp = safeCorrect * 5
  // Perfect-session bonus only applies when there are cards to answer
  if (safeTotal >= 5 && safeCorrect === safeTotal) xp += 30
  if (isFirstSession) xp += 10
  return xp
}

export function calcSessionPoints(correct, total) {
  const safeCorrect = Math.max(0, correct || 0)
  const safeTotal   = Math.max(0, total   || 0)

  let pts = safeCorrect * 10
  if (safeTotal >= 5 && safeCorrect === safeTotal) pts += 50
  return pts
}

export function checkNewBadges(stats, badgeDefs) {
  // Guard: badges may be undefined on a freshly-created stats object
  const earnedBadges = stats.badges || []
  return badgeDefs.filter(b => {
    if (earnedBadges.includes(b.id)) return false
    try {
      return b.condition(stats)
    } catch {
      // If a badge condition throws (e.g. references a missing field), skip it
      return false
    }
  }).map(b => b.id)
}
