/* Eduquest — Login + Home screens */
const { useState: useStateH } = React;

function LoginScreen({ onLogin }) {
  const [lang, setLang] = useStateH('EN');
  return (
    <div className="eq-scroll">
      <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: '70px 26px 40px' }}>
        {/* language switch */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
          {['EN','RU','UZ'].map(l => (
            <button key={l} onClick={() => setLang(l)} className="eq-chip"
              style={{ background: lang === l ? 'var(--primary)' : 'var(--surface)', color: lang === l ? '#fff' : 'var(--ink-2)', boxShadow: 'var(--shadow-sm)' }}>
              {l}
            </button>
          ))}
        </div>

        {/* hero */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 6 }}>
          <div className="eq-float" style={{ fontSize: 88, lineHeight: 1, marginBottom: 6, filter: 'drop-shadow(0 14px 22px rgba(124,92,252,0.35))' }}>🦉</div>
          <div className="eq-eyebrow" style={{ color: 'var(--primary)' }}>EDUQUEST.UZ</div>
          <h1 style={{ fontSize: '2.5rem', lineHeight: 1.05, marginTop: 4 }}>Learn a little<br/>every day.</h1>
          <p className="eq-muted" style={{ fontSize: '1.02rem', maxWidth: 280, marginTop: 8 }}>
            Fun lessons, daily streaks, and a class leaderboard. Let's go!
          </p>
        </div>

        {/* actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button className="eq-btn" onClick={onLogin}>Start learning →</button>
          <button className="eq-btn ghost" onClick={onLogin}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <span style={{ fontSize: '1.1rem' }}>G</span> Continue with Google
          </button>
          <p className="eq-muted" style={{ textAlign: 'center', fontSize: '0.84rem', marginTop: 4 }}>
            Already have an account? <span style={{ color: 'var(--primary)', fontWeight: 700 }}>Log in</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function StreakWeek({ week }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
      {week.map((d, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, flex: 1 }}>
          <div style={{
            width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 15,
            background: d.done ? 'var(--streak)' : d.today ? 'var(--streak-soft)' : 'var(--surface-3)',
            color: d.done ? '#fff' : 'var(--ink-3)',
            border: d.today ? '2px dashed var(--streak)' : 'none',
            boxShadow: d.done ? '0 4px 10px rgba(255,138,51,0.35)' : 'none',
          }}>
            {d.done ? '🔥' : d.today ? '' : ''}
          </div>
          <span style={{ fontSize: '0.66rem', fontWeight: 800, color: d.today ? 'var(--streak)' : 'var(--ink-3)', fontFamily: 'var(--font-display)' }}>{d.d}</span>
        </div>
      ))}
    </div>
  );
}

function HomeScreen({ onStart, onTab }) {
  const D = window.EQ_DATA;
  const u = D.user;
  const goalPct = Math.round((D.daily.done / D.daily.goal) * 100);
  const left = Math.max(0, D.daily.goal - D.daily.done);

  return (
    <div className="eq-scroll">
      <div className="eq-pad eq-stagger">

        {/* greeting row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div className="eq-eyebrow">{new Date().toLocaleDateString('en', { weekday: 'long' })}</div>
            <h1 style={{ fontSize: '1.7rem', marginTop: 2 }}>Hi, {u.name} 👋</h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <span className="eq-stat-pill" style={{ color: 'var(--streak)' }}>🔥 {u.streak}</span>
            <span className="eq-stat-pill" style={{ color: 'var(--sky)' }}>💎 {u.gems}</span>
          </div>
        </div>

        {/* mascot tip */}
        <div style={{ marginBottom: 16 }}>
          <Mascot message={left === 0
            ? "Daily goal smashed! Want a bonus round? \uD83C\uDF1F"
            : `Just ${left} more cards to hit today's goal. You've got this! \uD83D\uDCAA`} />
        </div>

        {/* continue learning — hero card */}
        <div className="eq-card eq-tap" onClick={onStart}
          style={{ padding: 0, overflow: 'hidden', marginBottom: 16, border: 'none' }}>
          <div style={{ background: `linear-gradient(135deg, ${D.continueLesson.color}, ${u.avatarColor.includes('FF5C93') ? '#9B6BFF' : D.continueLesson.color})`, padding: '18px 18px 16px', color: '#fff', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', right: -24, top: -24, fontSize: 130, opacity: 0.18, lineHeight: 1 }}>{D.continueLesson.emoji}</div>
            <div style={{ position: 'relative' }}>
              <div style={{ fontFamily: 'var(--font-body)', fontWeight: 800, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.85 }}>Continue learning</div>
              <div className="display" style={{ fontSize: '1.45rem', fontWeight: 600, marginTop: 4 }}>{D.continueLesson.title}</div>
              <div style={{ fontSize: '0.86rem', opacity: 0.9, marginTop: 1 }}>{D.continueLesson.unit} · {D.continueLesson.sub}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}>
                <div className="eq-track" style={{ flex: 1, background: 'rgba(255,255,255,0.25)' }}>
                  <div className="eq-fill" style={{ width: `${D.continueLesson.pct}%`, background: '#fff' }} />
                </div>
                <span className="display" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{D.continueLesson.pct}%</span>
              </div>
            </div>
          </div>
          <div style={{ padding: '13px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface)' }}>
            <span className="eq-muted" style={{ fontSize: '0.84rem', fontWeight: 700, whiteSpace: 'nowrap' }}>Lesson 3 of 5</span>
            <span className="display" style={{ color: 'var(--primary)', fontWeight: 700, whiteSpace: 'nowrap' }}>Resume →</span>
          </div>
        </div>

        {/* daily goal + streak week */}
        <div className="eq-card" style={{ padding: 18, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Ring pct={goalPct} size={64} stroke={8} color={goalPct >= 100 ? 'var(--success)' : 'var(--streak)'}>
              <span style={{ fontSize: '0.95rem', color: 'var(--ink)' }}>{D.daily.done}/{D.daily.goal}</span>
            </Ring>
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: '1.1rem' }}>Daily Goal</h3>
              <p className="eq-muted" style={{ fontSize: '0.88rem', marginTop: 2 }}>
                {left === 0 ? 'Done for today! 🎉' : `${left} more cards to keep your streak`}
              </p>
            </div>
          </div>
          <div style={{ height: 1, background: 'var(--line)', margin: '16px 0 14px' }} />
          <StreakWeek week={D.week} />
        </div>

        {/* subjects */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '4px 2px 12px' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Your subjects</h2>
          <span className="display" style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }} onClick={() => onTab('learn')}>See all</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
          {D.subjects.map(s => (
            <div key={s.id} className="eq-card eq-tap" onClick={onStart} style={{ padding: 15 }}>
              <div style={{ width: 46, height: 46, borderRadius: 14, background: s.soft, display: 'grid', placeItems: 'center', fontSize: 24, marginBottom: 12 }}>{s.emoji}</div>
              <h3 style={{ fontSize: '1.02rem' }}>{s.label}</h3>
              <div className="eq-muted" style={{ fontSize: '0.76rem', marginTop: 1, marginBottom: 10 }}>{s.lessons} lessons</div>
              <div className="eq-track" style={{ height: 9 }}>
                <div className="eq-fill" style={{ width: `${s.pct}%`, background: s.color }} />
              </div>
            </div>
          ))}
        </div>

        {/* homework */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '4px 2px 12px' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Homework</h2>
          <span className="eq-chip" style={{ background: 'var(--error-soft)', color: 'var(--error)' }}>{D.homework.length} due</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {D.homework.map(h => (
            <div key={h.id} className="eq-card eq-tap" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 13 }}>
              <div style={{ width: 44, height: 44, borderRadius: 13, background: h.urgent ? 'var(--error-soft)' : 'var(--surface-3)', display: 'grid', placeItems: 'center', fontSize: 21, flex: 'none' }}>{h.type}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="display" style={{ fontWeight: 600, fontSize: '0.96rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.title}</div>
                <div style={{ fontSize: '0.78rem', marginTop: 2, color: h.urgent ? 'var(--error)' : 'var(--ink-2)', fontWeight: 700 }}>{h.subject} · Due {h.due}</div>
              </div>
              <span style={{ color: 'var(--ink-3)', fontSize: 22 }}>›</span>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

Object.assign(window, { LoginScreen, HomeScreen });
