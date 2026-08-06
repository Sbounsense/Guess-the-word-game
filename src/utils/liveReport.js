import { supabase } from '../lib/supabase.js'

// Streams a student's test activity to `live_test_answers` so the teacher's
// live monitor updates in realtime. Sentinel question indexes:
//   -1 → student joined the test
//   -2 → student submitted the test
// Failures are swallowed — live reporting must never break the test itself.
export function reportLiveAnswer({ testId, student, questionIndex, answer = '', isCorrect = false }) {
  return supabase.from('live_test_answers').upsert({
    id: `lta_${testId}_${student.id}_${questionIndex}`,
    test_id: testId,
    student_id: student.id,
    student_name: student.name || 'Student',
    avatar_color: student.avatarColor || '#7C5CFC',
    question_index: questionIndex,
    answer: answer === null || answer === undefined ? '' : String(answer),
    is_correct: !!isCorrect,
    answered_at: new Date().toISOString(),
  }).then(() => {}, () => {})
}

export const JOINED_SENTINEL = -1
export const SUBMITTED_SENTINEL = -2
