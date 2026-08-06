// SM-2-lite spaced repetition scheduling for flashcards.
// Review state lives in the `card_reviews` table, one row per
// (student, deck, card_index).

export const localToday = () => {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm   = String(d.getMonth() + 1).padStart(2, '0')
  const dd   = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const addDays = (days) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const yyyy = d.getFullYear()
  const mm   = String(d.getMonth() + 1).padStart(2, '0')
  const dd   = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// Returns the next schedule fields { ease, reps, interval_days, due_date }
// given the previous review row (or undefined for a first review).
export function scheduleReview(prev, wasCorrect) {
  const ease = prev?.ease ?? 2.5
  const reps = prev?.reps ?? 0

  if (!wasCorrect) {
    // Lapse: harder ease, card is due again today.
    return {
      ease: Math.max(1.3, ease - 0.2),
      reps: 0,
      interval_days: 0,
      due_date: localToday(),
    }
  }

  const newReps  = reps + 1
  const interval = newReps === 1 ? 1
    : newReps === 2 ? 3
    : Math.max(4, Math.round((prev?.interval_days || 3) * ease))

  return {
    ease: Math.min(2.8, ease + 0.05),
    reps: newReps,
    interval_days: interval,
    due_date: addDays(interval),
  }
}

export const isDue = (review) => !!review && review.due_date <= localToday()
