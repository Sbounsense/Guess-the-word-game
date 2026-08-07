export const BADGE_DEFS = [
  {
    id: 'first_correct',
    name: 'First Answer',
    icon: 'sparkle',
    description: 'Answer your first question correctly',
    condition: (s) => (s.totalCorrect ?? 0) >= 1,
  },
  {
    id: 'perfect_session',
    name: 'Flawless',
    icon: 'gem',
    description: 'Get 100% on a session with 5+ cards',
    // _lastSessionPerfect is an ephemeral flag set only during recordSession;
    // it is never persisted, so guard against it being absent.
    condition: (s) => s._lastSessionPerfect === true,
  },
  {
    id: 'streak_3',
    name: 'On a Roll',
    icon: 'flame',
    description: '3-day study streak',
    condition: (s) => (s.currentStreak ?? 0) >= 3,
  },
  {
    id: 'streak_7',
    name: 'Week Warrior',
    icon: 'bolt',
    description: '7-day study streak',
    condition: (s) => (s.currentStreak ?? 0) >= 7,
  },
  {
    id: 'streak_30',
    name: 'Monthly Master',
    icon: 'trophy',
    description: '30-day study streak',
    condition: (s) => (s.currentStreak ?? 0) >= 30,
  },
  {
    id: 'level_3',
    name: 'Rising Scholar',
    icon: 'book',
    description: 'Reach Level 3',
    condition: (s) => (s.totalXP ?? 0) >= 250,
  },
  {
    id: 'level_5',
    name: 'Master Learner',
    icon: '🎓',
    description: 'Reach Level 5',
    condition: (s) => (s.totalXP ?? 0) >= 850,
  },
  {
    id: 'century',
    name: 'Centurion',
    icon: '💯',
    description: 'Answer 100 questions correctly',
    condition: (s) => (s.totalCorrect ?? 0) >= 100,
  },
  {
    id: 'sessions_10',
    name: 'Dedicated',
    icon: 'book',
    description: 'Complete 10 study sessions',
    condition: (s) => (s.totalSessions ?? 0) >= 10,
  },
]
