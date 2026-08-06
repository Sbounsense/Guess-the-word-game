/* Eduquest — Leaderboard (league) + Profile */

function LeaderboardScreen() {
  const D = window.EQ_DATA;
  const rows = D.leaderboard;
  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);
  // podium order: 2nd, 1st, 3rd
  const podium = [top3[1], top3[0], top3[2]];
  const heights = [78, 104, 62];
  const medals = ['🥈', '🥇', '🥉'];
  const podColors = ['#C0C7D6', '#FFB020', '#E59866'];

  return (
    <div className="eq-scroll">
      <div className="eq-pad eq-stagger">

        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div style={{ fontSize: 40, lineHeight: 1 }}>👑</div>
          <h1 style={{ fontSize: '1.6rem', marginTop: 4 }}>Gold League</h1>
          <p className="eq-muted" style={{ fontSize: '0.88rem', marginTop: 2 }}>Top 3 move up · ends in 2 days</p>
        </div>

        {/* podium */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 10, margin: '18px 0 6px' }}>
          {podium.map((p, idx) => p && (
            <div key={p.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, maxWidth: 100 }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>{medals[idx]}</div>
              <div style={{ position: 'relative' }}>
                <Avatar name={p.name} color={p.color} size={idx === 1 ? 58 : 48} />
                {idx === 1 && <div className="eq-float" style={{ position: 'absolute', top: -22, left: '50%', transform: 'translateX(-50%)', fontSize: 22 }}>👑</div>}
              </div>
              <div className="display" style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 7, whiteSpace: 'nowrap' }}>{p.name}</div>
              <div className="display" style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--gold)', marginBottom: 4, whiteSpace: 'nowrap' }}>{p.xp.toLocaleString()}</div>
              <div style={{ width: '100%', height: heights[idx], background: `linear-gradient(180deg, ${podColors[idx]}, ${podColors[idx]}cc)`, borderRadius: '14px 14px 0 0', marginTop: 8, display: 'grid', placeItems: 'center', color: '#fff', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.4rem', boxShadow: 'var(--shadow)' }}>
                {idx === 0 ? 2 : idx === 1 ? 1 : 3}
              </div>
            </div>
          ))}
        </div>

        {/* rest of the list */}
        <div className="eq-card" style={{ padding: 6, marginTop: 14 }}>
          {rest.map((p, k) => (
            <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 12px', borderRadius: 'var(--r)', background: p.you ? 'var(--primary-soft)' : 'transparent' }}>
              <span className="display" style={{ width: 22, textAlign: 'center', fontWeight: 700, color: 'var(--ink-3)', fontSize: '0.95rem' }}>{k + 4}</span>
              <Avatar name={p.name} color={p.color} size={38} />
              <div style={{ flex: 1 }}>
                <div className="display" style={{ fontWeight: 600, fontSize: '0.96rem', color: p.you ? 'var(--primary)' : 'var(--ink)' }}>{p.name}{p.you ? ' (You)' : ''}</div>
              </div>
              <span style={{ fontSize: 12, color: p.up ? 'var(--success)' : 'var(--ink-3)' }}>{p.up ? '▲' : '–'}</span>
              <span className="display" style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--ink-2)' }}>{p.xp}</span>
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <span className="eq-chip" style={{ background: 'var(--success-soft)', color: 'var(--success-deep)' }}>You're #2 — keep it up to get promoted! 🚀</span>
        </div>
      </div>
    </div>
  );
}

function ProfileScreen({ tweaks }) {
  const D = window.EQ_DATA;
  const u = D.user;
  const lvlPct = Math.round((u.xpInLevel / u.xpForLevel) * 100);
  const earned = D.badges.filter(b => b.earned);

  return (
    <div className="eq-scroll">
      <div className="eq-pad eq-stagger">

        {/* profile header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 18 }}>
          <div style={{ position: 'relative' }}>
            <Ring pct={lvlPct} size={104} stroke={7} color="var(--primary)">
              <div className="eq-avatar" style={{ width: 80, height: 80, fontSize: 34, background: u.avatarColor }}>{u.avatar}</div>
            </Ring>
            <div className="display" style={{ position: 'absolute', bottom: -2, left: '50%', transform: 'translateX(-50%)', background: 'var(--gold)', color: '#fff', fontWeight: 700, fontSize: '0.74rem', padding: '3px 12px', borderRadius: 'var(--r-pill)', boxShadow: 'var(--shadow-sm)', whiteSpace: 'nowrap' }}>LVL {u.level}</div>
          </div>
          <h1 style={{ fontSize: '1.6rem', marginTop: 16 }}>{u.name}</h1>
          <div className="eq-muted" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{u.levelLabel} · {u.handle}</div>

          <div style={{ width: '100%', marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7, fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.8rem' }}>
              <span className="eq-muted">Level {u.level}</span>
              <span style={{ color: 'var(--primary)' }}>{u.xpInLevel} / {u.xpForLevel} XP</span>
            </div>
            <div className="eq-track"><div className="eq-fill" style={{ width: `${lvlPct}%` }} /></div>
          </div>
        </div>

        {/* stat tiles */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11, marginBottom: 22 }}>
          {D.stats.map(s => (
            <div key={s.label} className="eq-card" style={{ padding: 15, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--surface-3)', display: 'grid', placeItems: 'center', fontSize: 21, flex: 'none' }}>{s.emoji}</div>
              <div>
                <div className="display" style={{ fontSize: '1.3rem', fontWeight: 700, lineHeight: 1 }}>{s.value}</div>
                <div className="eq-muted" style={{ fontSize: '0.72rem', fontWeight: 700, marginTop: 3 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* badges */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 2px 12px' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Badges</h2>
          <span className="eq-muted display" style={{ fontWeight: 700, fontSize: '0.86rem' }}>{earned.length}/{D.badges.length}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 11 }}>
          {D.badges.map(b => (
            <div key={b.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: b.earned ? 1 : 0.55 }}>
              <div style={{ width: '100%', aspectRatio: '1', borderRadius: 16, display: 'grid', placeItems: 'center', fontSize: 26, background: b.earned ? b.color : 'var(--surface-3)', boxShadow: b.earned ? 'var(--shadow-sm)' : 'none', filter: b.earned ? 'none' : 'grayscale(1)', position: 'relative' }}>
                {b.earned ? b.emoji : '🔒'}
              </div>
              <span className="display" style={{ fontSize: '0.62rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.1, color: 'var(--ink-2)' }}>{b.name}</span>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

Object.assign(window, { LeaderboardScreen, ProfileScreen });
