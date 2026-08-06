// Use local calendar date to avoid UTC-offset issues (e.g. a user studying at
// 11 pm in UTC-5 would get tomorrow's date if we used toISOString()).
const today = () => {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm   = String(d.getMonth() + 1).padStart(2, '0')
  const dd   = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// Both a and b must be YYYY-MM-DD strings.  Parsing them with an explicit time
// of T00:00:00 in LOCAL time (via the Date constructor with year/month/day
// arguments) avoids the UTC-midnight ambiguity of `new Date("2024-01-15")`.
const parseLocalDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const daysBetween = (a, b) => {
  const ms = parseLocalDate(b) - parseLocalDate(a)
  return Math.round(ms / 86400000)
}

const MAX_FREEZES = 3

export function updateStreak(gamification) {
  const t    = today()
  const last = gamification.lastStudyDate

  // Already studied today — do not increment the streak a second time.
  if (last === t) return gamification

  const diff    = last ? daysBetween(last, t) : null
  let   freezes = gamification.streakFreezes || 0
  let   newStreak

  if (diff === 1) {
    // Yesterday → consecutive day.
    newStreak = (gamification.currentStreak || 0) + 1
  } else if (diff !== null && diff > 1 && freezes >= diff - 1) {
    // Missed day(s), but freezes cover the gap — consume one per missed day
    // and keep the streak alive.
    freezes  -= diff - 1
    newStreak = (gamification.currentStreak || 0) + 1
  } else {
    newStreak = 1
  }

  // Earn a freeze at every 7-day milestone (capped).
  if (newStreak % 7 === 0) freezes = Math.min(MAX_FREEZES, freezes + 1)

  const longestStreak = Math.max(gamification.longestStreak || 0, newStreak)

  return { ...gamification, currentStreak: newStreak, longestStreak, lastStudyDate: t, streakFreezes: freezes }
}
