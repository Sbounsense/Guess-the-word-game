/* Eduquest mock data — plain global (window.EQ_DATA) */
window.EQ_DATA = {
  user: {
    name: 'Aziza',
    handle: '@aziza',
    avatar: 'A',
    avatarColor: 'linear-gradient(135deg,#7C5CFC,#FF5C93)',
    level: 7,
    levelLabel: 'Word Wizard',
    xp: 2340,
    xpInLevel: 340,
    xpForLevel: 500,
    streak: 12,
    league: 'Gold League',
    rank: 2,
    gems: 480,
  },

  daily: { done: 7, goal: 10 },

  // streak week — last 7 days
  week: [
    { d: 'M', done: true },
    { d: 'T', done: true },
    { d: 'W', done: true },
    { d: 'T', done: true },
    { d: 'F', done: true },
    { d: 'S', done: false, today: true },
    { d: 'S', done: false },
  ],

  continueLesson: {
    title: 'Everyday English',
    unit: 'Unit 4 · Lesson 3',
    sub: 'Around the City',
    pct: 60,
    color: '#7C5CFC',
    emoji: '🗣️',
  },

  subjects: [
    { id: 'eng',  label: 'English',  emoji: '🗣️', color: '#7C5CFC', soft: '#EEE9FF', pct: 60, lessons: 12 },
    { id: 'math', label: 'Math',     emoji: '➗', color: '#2BA6FF', soft: '#D9EFFF', pct: 35, lessons: 9 },
    { id: 'sci',  label: 'Science',  emoji: '🔬', color: '#1FB585', soft: '#DAF6EC', pct: 80, lessons: 8 },
    { id: 'hist', label: 'History',  emoji: '📜', color: '#FF8A33', soft: '#FFEBD9', pct: 20, lessons: 6 },
  ],

  homework: [
    { id: 'h1', title: 'Write 5 sentences with new words', type: '✏️', due: 'Today', urgent: true, subject: 'English' },
    { id: 'h2', title: 'Quiz: Past Simple verbs', type: '🧠', due: 'Tomorrow', urgent: false, subject: 'English' },
  ],

  // study session deck — English vocabulary
  deck: {
    title: 'Around the City',
    subject: 'English',
    emoji: '🗣️',
    color: '#7C5CFC',
    cards: [
      { term: 'Pharmacy',   definition: 'A shop where you buy medicine',            hint: 'You go here when you are sick' },
      { term: 'Crossroads', definition: 'A place where two roads meet and cross',   hint: 'Look both ways here' },
      { term: 'Pavement',   definition: 'The path beside a road where people walk',  hint: 'Not for cars' },
      { term: 'Library',    definition: 'A building where you borrow books',         hint: 'Quiet, please!' },
      { term: 'Bakery',     definition: 'A shop that sells fresh bread and cakes',   hint: 'Smells delicious' },
      { term: 'Fountain',   definition: 'A structure that shoots water into the air', hint: 'Found in city squares' },
    ],
  },

  leaderboard: [
    { name: 'Jasur',  xp: 3120, avatar: 'J', color: '#2BA6FF', up: true },
    { name: 'Aziza',  xp: 2340, avatar: 'A', color: '#7C5CFC', you: true },
    { name: 'Malika', xp: 2180, avatar: 'M', color: '#FF5C93', up: false },
    { name: 'Diyor',  xp: 1990, avatar: 'D', color: '#1FB585', up: true },
    { name: 'Kamola', xp: 1740, avatar: 'K', color: '#FF8A33', up: false },
    { name: 'Sardor', xp: 1520, avatar: 'S', color: '#FFB020', up: true },
    { name: 'Nigora', xp: 1310, avatar: 'N', color: '#9B6BFF', up: false },
    { name: 'Bobur',  xp: 1180, avatar: 'B', color: '#2BC4C4', up: false },
  ],

  badges: [
    { id: 'b1', emoji: '🔥', name: 'On Fire',     desc: '7-day streak',         earned: true,  color: '#FF8A33' },
    { id: 'b2', emoji: '⚡', name: 'Quick Mind',   desc: '10 correct in a row',  earned: true,  color: '#FFB020' },
    { id: 'b3', emoji: '🎯', name: 'Sharpshooter', desc: '100% on a quiz',       earned: true,  color: '#1FB585' },
    { id: 'b4', emoji: '🦉', name: 'Night Owl',    desc: 'Study after 9pm',      earned: true,  color: '#7C5CFC' },
    { id: 'b5', emoji: '🏆', name: 'Champion',     desc: 'Win your league',      earned: false, color: '#FFB020' },
    { id: 'b6', emoji: '💎', name: 'Collector',    desc: 'Earn 1000 gems',       earned: false, color: '#2BA6FF' },
    { id: 'b7', emoji: '📚', name: 'Bookworm',     desc: 'Finish 10 lessons',    earned: false, color: '#FF5C93' },
    { id: 'b8', emoji: '🚀', name: 'Rocket',       desc: 'Reach level 10',       earned: false, color: '#9B6BFF' },
  ],

  stats: [
    { label: 'Day streak', value: 12, emoji: '🔥' },
    { label: 'Total XP',   value: '2.3k', emoji: '⭐' },
    { label: 'Lessons',    value: 34, emoji: '📘' },
    { label: 'Accuracy',   value: '91%', emoji: '🎯' },
  ],
};
