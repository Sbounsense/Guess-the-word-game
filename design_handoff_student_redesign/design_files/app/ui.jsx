/* Eduquest — shared UI primitives. Exports to window. */
const { useState, useEffect, useRef } = React;

/* Progress ring */
function Ring({ pct = 0, size = 56, stroke = 6, color = 'var(--primary)', track = 'var(--surface-3)', children, labelStyle }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div className="eq-ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset .9s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      <div className="eq-ring-label" style={labelStyle}>{children}</div>
    </div>
  );
}

/* Avatar bubble */
function Avatar({ name, color, size = 44, fontSize }) {
  return (
    <div className="eq-avatar" style={{ width: size, height: size, fontSize: fontSize || size * 0.42, background: color }}>
      {(name || '?')[0].toUpperCase()}
    </div>
  );
}

/* Confetti burst overlay */
function Confetti({ run = true, count = 64 }) {
  const colors = ['#7C5CFC','#FF5C93','#1FB585','#FFB020','#2BA6FF','#FF8A33'];
  const pieces = useRef(
    Array.from({ length: count }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      dur: 1.6 + Math.random() * 1.4,
      color: colors[i % colors.length],
      size: 7 + Math.random() * 8,
      rect: Math.random() > 0.5,
    }))
  ).current;
  if (!run) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 60 }}>
      {pieces.map(p => (
        <div key={p.id} style={{
          position: 'absolute', top: -20, left: `${p.left}%`,
          width: p.size, height: p.rect ? p.size * 0.5 : p.size,
          background: p.color, borderRadius: p.rect ? 2 : '50%',
          animation: `eq-confetti ${p.dur}s ${p.delay}s cubic-bezier(.4,.1,.7,1) forwards`,
        }} />
      ))}
    </div>
  );
}

/* Icon set — simple stroke icons for nav (no emoji) */
function NavIcon({ name, active }) {
  const s = { width: 25, height: 25, fill: 'none', stroke: 'currentColor', strokeWidth: active ? 2.4 : 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const fillIf = active ? 'currentColor' : 'none';
  switch (name) {
    case 'home': return (
      <svg viewBox="0 0 24 24" {...s}><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : 0} /><path d="M9.5 20v-5.5h5V20" /></svg>
    );
    case 'learn': return (
      <svg viewBox="0 0 24 24" {...s}><path d="M3 5.5A2 2 0 015 4h5.5v15H5a2 2 0 00-2 2V5.5z" fill={fillIf} fillOpacity={active ? 0.16 : 0} /><path d="M21 5.5A2 2 0 0019 4h-5.5v15H19a2 2 0 012 2V5.5z" fill={fillIf} fillOpacity={active ? 0.16 : 0} /></svg>
    );
    case 'trophy': return (
      <svg viewBox="0 0 24 24" {...s}><path d="M7 4h10v4a5 5 0 01-10 0V4z" fill={fillIf} fillOpacity={active ? 0.16 : 0} /><path d="M7 5H4v2a3 3 0 003 3M17 5h3v2a3 3 0 01-3 3M9 19h6M12 14v5" /></svg>
    );
    case 'profile': return (
      <svg viewBox="0 0 24 24" {...s}><circle cx="12" cy="8.5" r="3.6" fill={fillIf} fillOpacity={active ? 0.16 : 0} /><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" fill={fillIf} fillOpacity={active ? 0.16 : 0} /></svg>
    );
    default: return null;
  }
}

function BottomNav({ tab, onTab }) {
  const items = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'learn', label: 'Learn', icon: 'learn' },
    { id: 'leaderboard', label: 'League', icon: 'trophy' },
    { id: 'profile', label: 'Profile', icon: 'profile' },
  ];
  return (
    <nav className="eq-nav">
      {items.map(it => (
        <button key={it.id} className={`eq-nav-btn ${tab === it.id ? 'active' : ''}`} onClick={() => onTab(it.id)}>
          <span className="eq-nav-ico"><NavIcon name={it.icon} active={tab === it.id} /></span>
          {it.label}
        </button>
      ))}
    </nav>
  );
}

/* Top safe-area greeting header bar used across screens */
function ScreenHead({ title, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
      <h1 style={{ fontSize: '1.7rem' }}>{title}</h1>
      {right}
    </div>
  );
}

/* Animated count-up number */
function CountUp({ to, dur = 900, prefix = '', suffix = '' }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setV(to); return; }
    let raf; const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setV(to * e);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span>{prefix}{Math.round(v)}{suffix}</span>;
}

/* Owl mascot companion with a speech bubble */
function Mascot({ message, size = 50 }) {
  return (
    <div className="eq-mascot">
      <div className="eq-float" style={{ fontSize: size, lineHeight: 1, flex: 'none', filter: 'drop-shadow(0 8px 12px rgba(124,92,252,0.28))' }}>🦉</div>
      <div className="eq-bubble">{message}</div>
    </div>
  );
}

Object.assign(window, { Ring, Avatar, Confetti, NavIcon, BottomNav, ScreenHead, CountUp, Mascot });
