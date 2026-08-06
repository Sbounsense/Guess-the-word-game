# Handoff: Eduquest Student Experience Redesign

## Overview
A student-facing redesign of **Eduquest.uz** — a gamified flashcard/study platform (students, teachers, admins). This package covers the **student** side only: Login, Home dashboard, a Duolingo-style lesson **Learn** path, the **Study session game** (multiple-choice with flip-to-hint), the end-of-lesson **celebration** screen, the **League** (leaderboard), and the **Profile** (level, stats, badges). The goal: make the app friendlier, more motivating, and more fun for school-age students — bright, rounded, playful, with prominent gamification (streaks, XP, levels, leagues, badges, combos, confetti).

---

## About the Design Files
The files in `design_files/` are a **design reference built in HTML/React + inline Babel**, run as a single static prototype inside a simulated iPhone frame. **They are not production code to copy directly.** They exist to show the intended look, layout, copy, motion, and interaction.

Your task is to **recreate these designs inside the existing Eduquest codebase**, using its established stack and conventions:
- **Vite + React 18**, `react-router-dom` routing
- **CSS Modules** (`*.module.css`) per component — this is how the app already styles everything; keep that pattern
- Context providers already exist and should be reused: `AuthContext`, `DataContext`, `GamificationContext`, `LanguageContext` (i18n via `useLanguage().t(...)`)
- Existing student pages live in `src/pages/student/` and shared UI in `src/components/ui/`, `src/components/game/`, `src/components/gamification/`, `src/components/layout/`

Do **not** introduce the iPhone bezel, the `IOSDevice` frame, or the `tweaks-panel.jsx` into the real app — those are prototype scaffolding only. The app is a responsive web app; the prototype just previews it at phone width. Build mobile-first but make it responsive (the existing dashboard already has a desktop two-column layout you can keep).

The prototype's mock data lives in `design_files/app/data.js` — in the real app, pull the equivalent values from the existing contexts/services (`getUserStats`, `getProgress`, `getModules`, `getWeeklyTests`, leaderboard data, `badges.js`, etc.) instead of hardcoding.

---

## Fidelity
**High-fidelity.** Final colors, typography, spacing, radii, shadows, motion, and copy are all specified below and in the CSS. Recreate the UI faithfully, but express it through CSS Modules + the existing component structure rather than the prototype's inline styles. The single source of truth for tokens is `design_files/app/styles.css` (the `.eq-app` token block) — port those into the app's global stylesheet / a CSS variables file.

---

## Design Tokens
Port these into the app's `:root` (light) and a `.dark` scope. Full definitions are in `design_files/app/styles.css`.

### Color — Light (default)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#F1ECFB` | app background (with radial wash to `#E9E2FA`) |
| `--surface` | `#FFFFFF` | cards |
| `--surface-2` | `#FBF9FF` | subtle raised |
| `--surface-3` | `#F4F0FE` | track / chip fills |
| `--ink` | `#2B2547` | primary text (deep violet-ink, not pure black) |
| `--ink-2` | `#6E6790` | secondary text |
| `--ink-3` | `#A39CC0` | tertiary / disabled |
| `--line` | `#EBE6F7` | hairline borders |
| `--line-strong` | `#DED7F0` | input/option borders, button shadow |
| `--primary` | `#7C5CFC` | brand violet (accent, default) |
| `--primary-deep` | `#5B3FD6` | 3D button shadow, gradient end |
| `--primary-soft` | `#EEE9FF` | tinted primary backgrounds |
| `--success` / `--success-deep` / `--success-soft` | `#1FB585` / `#149A6F` / `#DAF6EC` | correct, done |
| `--streak` / `--streak-soft` | `#FF8A33` / `#FFEBD9` | streak flames |
| `--gold` / `--gold-soft` | `#FFB020` / `#FFF1CF` | XP, level badge |
| `--pink` / `--pink-soft` | `#FF5C93` / `#FFE2EC` | accent |
| `--sky` / `--sky-soft` | `#2BA6FF` / `#D9EFFF` | gems, accent |
| `--error` / `--error-soft` | `#F0556B` / `#FFE0E4` | wrong, urgent |

### Color — Dark (`.dark` scope)
`--bg #17132A`, `--surface #211B3B`, `--surface-3 #2E2750`, `--ink #F1ECFF`, `--ink-2 #B6ACD9`, `--ink-3 #7A7099`, `--line #322A55`, `--line-strong #3D3466`. Soft accent backgrounds get darkened variants (see CSS). Accent/semantic hues stay the same.

### Accent options (theme switch)
The prototype lets users pick an accent (`--primary`, `--primary-deep`, `--primary-soft`): **Violet** `#7C5CFC/#5B3FD6/#EEE9FF` (default), **Blue** `#2BA6FF/#1C7FD6/#DCEFFF`, **Green** `#1FB585/#149A6F/#DAF6EC`, **Pink** `#FF5C93/#E03E78/#FFE2EC`. Optional to ship; if you do, drive it off a CSS variable on the root.

### Typography
- **Display / headings / numbers:** `Fredoka` (Google Fonts), weights 400–700, used at 500–600 for headings. Letter-spacing `-0.01em`.
- **Body / UI:** `Nunito` (Google Fonts), weights 400/600/700/800.
- Import: `https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800&display=swap`
- Eyebrow label: Nunito 800, `0.72rem`, `letter-spacing 0.1em`, uppercase, color `--ink-3`.
- Screen title (h1): Fredoka ~`1.7rem`. Section title (h2): ~`1.15rem`.

### Spacing / radius / shadow
- Radii: `--r-sm 12px`, `--r 18px`, `--r-lg 26px` (cards; user-tunable 12–34), `--r-xl 34px`, pill `999px`.
- Shadows: `--shadow-sm 0 2px 8px rgba(70,45,140,.06)`, `--shadow 0 10px 28px rgba(70,45,140,.10)`, `--shadow-lg 0 22px 50px rgba(70,45,140,.18)`.
- Screen padding: `60px 18px 124px` (top clears status area; bottom clears the nav bar).

### Signature button (chunky "3D push")
Primary buttons have a solid fill + a hard bottom shadow that collapses on press:
```css
.btn { background: var(--primary); color:#fff; border:none; border-radius: var(--r);
  font-family: var(--font-display); font-weight:600; font-size:1.06rem; padding:16px 22px;
  box-shadow: 0 5px 0 var(--primary-deep); transition: transform .07s, box-shadow .07s; }
.btn:active { transform: translateY(4px); box-shadow: 0 1px 0 var(--primary-deep); }
```
Variants: `.success` (green fill + green shadow), `.ghost` (white fill, primary text, `inset 0 0 0 2px var(--line-strong)` + `0 4px 0 var(--line-strong)`).

---

## Screens / Views

### 1. Login  → maps to `src/pages/LoginPage.jsx`
- **Purpose:** warm entry point.
- **Layout:** full-height column, padding `70px 26px 40px`. Top-right language switch (EN/RU/UZ pills — wire to `LanguageContext`). Centered hero (flex:1): floating 🦉 owl (88px, drop-shadow), eyebrow `EDUQUEST.UZ` in primary, h1 `Learn a little every day.` (~2.5rem Fredoka), muted subtitle. Bottom action stack: primary button **"Start learning →"**, ghost button **"Continue with Google"** (keep existing Google OAuth), tiny "Already have an account? Log in" line.
- The owl uses `eq-float` animation (gentle 3.4s up/down).

### 2. Home dashboard  → maps to `src/pages/student/StudentDashboard.jsx`
Vertical scroll, staggered entrance (transform-only slide-up, see Motion). Sections top→bottom:
1. **Greeting row:** left = weekday eyebrow + `Hi, {firstName} 👋` (h1). Right = two stat pills: `🔥 {streak}` (streak color) and `💎 {gems}` (sky). Pills are white, pill-radius, `--shadow-sm`.
2. **Mascot tip:** 🦉 owl (50px) + a speech bubble (`--surface`, `--line` border, left-pointing tail) with contextual copy, e.g. `Just {n} more cards to hit today's goal. You've got this! 💪` (or a "goal smashed" variant when done).
3. **Continue-learning hero card:** rounded card, no border. Top block = gradient (`135deg, var(--primary) → #9B6BFF`), white text, a large faded subject emoji bleeding off the top-right corner (opacity .18). Contains: eyebrow `CONTINUE LEARNING`, lesson title (Fredoka 1.45rem), `Unit 4 · Lesson 3 · Around the City`, then a white progress track (on translucent fill) + `60%`. Bottom block = white footer row: muted `Lesson 3 of 5` left, primary `Resume →` right. Whole card tappable → opens study session.
4. **Daily-goal card:** white card. Row = progress **Ring** (64px, 8px stroke, streak color, switches to success at 100%) showing `{done}/{goal}` in center, then `Daily Goal` h3 + muted line (`{n} more cards to keep your streak` / `Done for today! 🎉`). Divider. Below: **7-day streak strip** — 7 columns, each a 30px circle: completed days = streak fill + 🔥 + glow shadow; today = dashed streak border on soft fill; future = `--surface-3`. Weekday letter under each (today highlighted).
5. **Subjects:** section header `Your subjects` + `See all` (→ Learn tab). 2-col grid of cards: 46px rounded tile with subject soft-bg + emoji, subject name (h3), `{n} lessons` muted, then a thin 9px progress track in the subject's color. Tap → study/subject.
6. **Homework:** header `Homework` + a red soft chip `{n} due`. List of cards: 44px rounded icon tile (urgent = error-soft bg) with task emoji, title (ellipsis, 1 line), `{subject} · Due {date}` (red if urgent), chevron `›`.

Keep the existing desktop two-column layout (main + sidebar) for ≥900px; the above is the mobile column.

### 3. Learn — lesson path  → NEW student view (e.g. `src/pages/student/LearnPath.jsx`, route `/learn`)
- **Purpose:** show the unit as a playful progression.
- **Layout:** unit banner card (gradient like the hero, `UNIT 4 · ENGLISH` eyebrow, title, `3 of 7 lessons · keep going!`, big emoji). Below: a centered vertical **path** of lesson nodes that alternate left/right by `±52px`. Between consecutive nodes draw a 5px-wide, 26px-tall connector (`.done` = solid success; `.todo` = vertically dashed `--line-strong`).
- **Node:** 72×68 circle button with the 3D bottom shadow. States: **done** = success fill + small white ✓ chip top-right; **current** = primary fill, `eq-float` animation, a floating `START` bubble above (white, primary text, downward tail); **locked** = `--surface-3` fill, grayscale 🔒, not clickable. Emoji centered; label (Fredoka) under each, nowrap. Tap a non-locked node → study session.

### 4. Study session game  → maps to `src/components/game/MultipleChoice.jsx` + `src/pages/student/StudySession.jsx`
Full-screen, three regions:
- **Top bar (fixed):** ✕ exit (left) → progress **track** (fills `i/total*100%`) → combo readout `🔥 {combo}` (turns streak-color and pulses when combo>1).
- **Body (scroll):** subject eyebrow `{emoji} {deck} · {i+1} of {n}`, prompt `Which word means…` (h2). Then a **prompt card** (tappable to flip): front = the definition in quotes (1.18rem bold) + a `🔊 Hear the word` chip (uses `speechSynthesis`, already in the codebase); back = `💡 HINT` + the hint text. A tiny corner label reads `tap for a hint` / `tap to flip back`. Below: 4 **option buttons**, each = a 30px rounded letter chip (A–D) + the term, 1.04rem Fredoka.
- **Footer (fixed):** before checking, a primary **Check** button (disabled until an option is selected). After **Check**: footer background tints success-soft/error-soft, a feedback row appears (38px colored ✓/✕ circle + `Nice work!` / `Not quite` + either `+{xp} XP earned` or `Answer: {term}`), and the button becomes **Continue** (success variant when correct) / **Finish** on the last card.
- **Option states after checking:** correct = success border/bg + green letter chip showing ✓; chosen-wrong = error border/bg + red chip showing ✕; others dimmed (opacity .6). Selected-but-unchecked = primary border + soft bg.
- **Scoring:** correct gives `10 + min(combo,5)*2` XP (combo bonus); wrong resets combo to 0. A floating `+{xp} XP` rises and fades above the footer on a correct answer. Tally correct count + total XP for the result.

### 5. Lesson complete — celebration  → result state of `StudySession`
Centered column over a **confetti** burst (64 pieces, 90 on a perfect score). 🎉 emoji (🏆 if 100%) with a scale-`pop`. Eyebrow `LESSON COMPLETE`, h1 `Great job, {name}!` (or `Perfect score!`), muted encouragement line. A 3-up stat row of soft-tiled cards: **XP earned** `+{xp}` (gold, counts up), **Accuracy** `{pct}%` (success), **Correct** `{c}/{n}` (sky). Bottom: success button **`Claim {xp} XP →`** (→ home, commit XP/streak) + ghost **`Practice again`**.

### 6. League — leaderboard  → maps to `src/pages/student/Leaderboard.jsx`
- 👑 header, `Gold League` title, `Top 3 move up · ends in 2 days`.
- **Podium:** three columns in order 2-1-3. Each = medal (🥈/🥇/🥉), avatar (winner 58px with a floating 👑, others 48px), name (nowrap), XP in gold (nowrap, `toLocaleString`), then a colored pedestal bar (heights 78/104/62, radius top only, rank numeral centered in white). Pedestal colors: silver `#C0C7D6`, gold `#FFB020`, bronze `#E59896`.
- **List (rank 4+):** card with rows = rank number, 38px avatar, name (the current user's row is highlighted with `--primary-soft` bg + primary name + `(You)`), up/▲ or `–` indicator, XP. End with a success chip: `You're #2 — keep it up to get promoted! 🚀`.
- Pull real standings from the existing leaderboard/data source; avatar colors from user records.

### 7. Profile  → maps to `src/pages/student/Profile.jsx`
- **Header:** centered. A 104px **Ring** (level progress) wrapping an 80px gradient avatar; a gold `LVL {n}` pill overlapping the bottom. Name (h1), `{levelLabel} · {handle}` muted. Full-width level progress: `Level {n}` / `{xpInLevel} / {xpForLevel} XP` labels above the track.
- **Stat tiles:** 2-col grid, 4 cards (icon tile + big Fredoka number + label): Day streak 🔥, Total XP ⭐, Lessons 📘, Accuracy 🎯.
- **Badges:** header `Badges` + `{earned}/{total}`. 4-col grid. Earned = colored rounded tile (badge color bg) + emoji + `--shadow-sm`; locked = `--surface-3` tile, 🔒, grayscale, opacity .55. Name (Fredoka, 0.62rem) under each. Source from existing `src/data/badges.js`.

---

## Interactions & Behavior
- **Navigation:** bottom tab bar (Home / Learn / League / Profile) — but in the real app this is `src/components/layout/Navbar.jsx`; apply the new active-state treatment: active item = primary color + a `--primary-soft` rounded pill behind the icon. Icons are simple 2px stroke SVGs (home, open-book, trophy, person). Hide the bottom nav during an active study session and the result screen.
- **Study loop:** select → **Check** → feedback (state styling + tinted footer + floating XP) → **Continue** → next card → … → **Finish** → celebration. Flip the prompt card any time before checking for a hint.
- **Card/button press feedback:** `.eq-tap` scales to `0.975` on `:active`; 3D buttons translate down 4px and flatten their shadow.
- **Speech:** `🔊 Hear the word` uses `window.speechSynthesis` (the codebase already does this in `MultipleChoice.jsx`).
- **Responsive:** mobile-first; keep the existing desktop dashboard two-column layout. Tap targets ≥ 44px.

## Motion
- **Entrance:** screen sections stagger in. **Important:** use **transform-only** slide-up (`@keyframes { from { transform: translateY(15px) } to { transform: translateY(0) } }`) with the end state visible by default — do **not** animate opacity from 0 on whole sections (it can trap content invisible for reduced-motion / SSR / print). Gate decorative motion behind `@media (prefers-reduced-motion: no-preference)`.
- **eq-float:** gentle ±7px, 3.4s ease-in-out infinite (owl, current node, crown).
- **pop:** scale 0.82→1.06→1 (emoji, START bubble, hint reveal).
- **confetti:** pieces fall translateY −10→560px + rotate 540°, fade out, staggered random delays; 1.6–3s.
- **XP float:** translateY 0→−54px, scale up then settle, fade out over 0.9s.
- **combo flame:** quick scale/rotate wobble (0.6s) when combo increments.
- Durations: entrance ~0.5s `cubic-bezier(.22,1,.36,1)`; press `.07–.1s`; ring fill `.9s`; progress track `.7s`.

## State Management
Reuse existing contexts — don't build new stores:
- `AuthContext` → `currentUser` (name, avatarColor, handle).
- `GamificationContext` → `getUserStats(userId)` (totalXP, currentStreak, longestStreak, totalSessions), level calc via `utils/gamification.js` (`calcLevel`).
- `DataContext` → modules/lessons/decks, homework + submissions, weekly/monthly tests + results, groups, `getProgress` for daily-goal math (today's cards/accuracy), leaderboard standings.
- `LanguageContext` → `t(key, vars)` for all copy (the prototype hardcodes English; wire every string through i18n — keys already exist for many, e.g. `student.welcomeBack`, `student.dailyGoal`, `student.cardsLeft`).
- **Local component state** for the study session: `currentIndex`, `selected`, `checked`, `flipped`, `combo`, `correctCount`, `xpEarned`. On finish, persist via the existing progress/XP write path (whatever `StudySession` currently calls).
- Theme (light/dark, accent) — optional; if added, persist to `localStorage` and toggle a class/var on the root.

## Assets
- **Fonts:** Fredoka + Nunito (Google Fonts) — add the `<link>` or self-host.
- **Icons:** emoji for subjects/badges/streak (the app already uses emoji — see `data/subjects.js`, `data/badges.js`); nav icons are inline SVG stroke paths (in `design_files/app/ui.jsx` → `NavIcon`).
- **Mascot:** 🦉 emoji (no custom art needed). If you later want a branded mascot, swap the emoji for an `<img>`/SVG of the same footprint.
- No raster image assets are required.

## Files (in this bundle)
- `design_files/Eduquest Student App.html` — entry; load order + fonts.
- `design_files/app/styles.css` — **all design tokens + component CSS** (the reference for everything visual).
- `design_files/app/data.js` — shape of the mock data (mirror with real context data).
- `design_files/app/ui.jsx` — `Ring`, `Avatar`, `Confetti`, `NavIcon`, `BottomNav`, `CountUp`, `Mascot`.
- `design_files/app/home.jsx` — Login + Home.
- `design_files/app/study.jsx` — Study session game + Result celebration.
- `design_files/app/social.jsx` — League + Profile.
- `design_files/app/app.jsx` — shell/routing + Learn path (`LearnScreen`) + theme tweaks.
- `design_files/frames/ios-frame.jsx`, `design_files/tweaks-panel.jsx` — **prototype scaffolding only; do not port.**

### Target files to touch in the real repo
`src/pages/LoginPage.jsx`, `src/pages/student/StudentDashboard.jsx`, `src/pages/student/Leaderboard.jsx`, `src/pages/student/Profile.jsx`, `src/pages/student/StudySession.jsx`, `src/components/game/MultipleChoice.jsx`, `src/components/layout/Navbar.jsx`, `src/components/gamification/*`, `src/index.css` (global tokens), plus a new `LearnPath` page/route. Match each component's existing `*.module.css`.
