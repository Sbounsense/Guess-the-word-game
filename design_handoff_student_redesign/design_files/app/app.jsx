/* Eduquest — app shell, routing, lesson path, tweaks */
const { useState: useStateA } = React;

/* ── Learn tab: winding lesson path ── */
function LearnScreen({ onStart }) {
  const D = window.EQ_DATA;
  const nodes = [
    { state: 'done',    emoji: '👋', label: 'Greetings' },
    { state: 'done',    emoji: '🏠', label: 'At Home' },
    { state: 'done',    emoji: '🍎', label: 'Food & Drink' },
    { state: 'current', emoji: '🗺️', label: 'Around the City' },
    { state: 'locked',  emoji: '🚌', label: 'Travel' },
    { state: 'locked',  emoji: '🛍️', label: 'Shopping' },
    { state: 'locked',  emoji: '🎬', label: 'Free Time' },
  ];
  const offsets = [-52, 52, -52, 52, -52, 52, -52];

  return (
    <div className="eq-scroll">
      <div className="eq-pad">
        {/* unit banner */}
        <div className="eq-card" style={{ padding: '16px 18px', marginBottom: 22, border: 'none', background: `linear-gradient(135deg, ${D.continueLesson.color}, #9B6BFF)`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-body)', fontWeight: 800, fontSize: '0.68rem', letterSpacing: '0.12em', opacity: 0.85 }}>UNIT 4 · ENGLISH</div>
            <div className="display" style={{ fontSize: '1.3rem', fontWeight: 600, marginTop: 2 }}>Everyday English</div>
            <div style={{ fontSize: '0.78rem', opacity: 0.9, marginTop: 3, fontWeight: 700 }}>3 of 7 lessons · keep going!</div>
          </div>
          <div style={{ fontSize: 38 }}>🗣️</div>
        </div>

        {/* path */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {nodes.map((n, i) => {
            const done = n.state === 'done';
            const current = n.state === 'current';
            const locked = n.state === 'locked';
            const bg = done ? 'var(--success)' : current ? 'var(--primary)' : 'var(--surface-3)';
            const shadow = done ? '0 5px 0 var(--success-deep)' : current ? '0 5px 0 var(--primary-deep)' : '0 4px 0 var(--line-strong)';
            const prevDone = i > 0 && nodes[i - 1].state === 'done';
            return (
              <React.Fragment key={i}>
                {i > 0 && <div className={`eq-path-line ${prevDone ? 'done' : 'todo'}`} />}
                <div style={{ transform: `translateX(${offsets[i]}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, position: 'relative' }}>
                  {current && (
                    <div className="eq-pop display" style={{ position: 'absolute', top: -32, background: 'var(--surface)', color: 'var(--primary)', fontWeight: 700, fontSize: '0.72rem', padding: '4px 13px', borderRadius: 'var(--r-pill)', boxShadow: 'var(--shadow)', whiteSpace: 'nowrap', zIndex: 3 }}>
                      START
                      <span style={{ position: 'absolute', bottom: -5, left: '50%', transform: 'translateX(-50%) rotate(45deg)', width: 10, height: 10, background: 'var(--surface)' }} />
                    </div>
                  )}
                  <button onClick={() => !locked && onStart()} disabled={locked}
                    className={current ? 'eq-float' : ''}
                    style={{ width: 72, height: 68, borderRadius: '50%', border: 'none', background: bg, boxShadow: shadow, cursor: locked ? 'default' : 'pointer', fontSize: 30, display: 'grid', placeItems: 'center', transition: 'transform .08s', position: 'relative' }}>
                    {locked ? <span style={{ fontSize: 24, filter: 'grayscale(1)', opacity: 0.6 }}>🔒</span> : done ? <span style={{ position: 'absolute', top: 5, right: 7, fontSize: 13, background: 'var(--surface)', borderRadius: '50%', width: 18, height: 18, display: 'grid', placeItems: 'center', color: 'var(--success)', boxShadow: 'var(--shadow-sm)' }}>✓</span> : null}
                    <span style={{ filter: locked ? 'grayscale(1)' : 'none', opacity: locked ? 0.5 : 1 }}>{n.emoji}</span>
                  </button>
                  <span className="display" style={{ fontSize: '0.76rem', fontWeight: 600, color: locked ? 'var(--ink-3)' : 'var(--ink)', whiteSpace: 'nowrap' }}>{n.label}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const ACCENTS = {
  Violet: ['#7C5CFC', '#5B3FD6', '#EEE9FF', '#342A63'],
  Blue:   ['#2BA6FF', '#1C7FD6', '#DCEFFF', '#143A55'],
  Green:  ['#1FB585', '#149A6F', '#DAF6EC', '#103E32'],
  Pink:   ['#FF5C93', '#E03E78', '#FFE2EC', '#3D1E2E'],
};

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": ["#7C5CFC", "#5B3FD6", "#EEE9FF", "#342A63"],
  "dark": false,
  "radius": 26,
  "motion": true
}/*EDITMODE-END*/;

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [mode, setMode] = useStateA('login');     // login | app
  const [tab, setTab] = useStateA('home');
  const [session, setSession] = useStateA('none'); // none | study | result
  const [result, setResult] = useStateA(null);

  const accent = Array.isArray(t.accent) ? t.accent : ACCENTS.Violet;
  const vars = {
    '--accent': accent[0],
    '--accent-deep': accent[1],
    '--accent-soft': accent[2],
    '--accent-soft-d': accent[3],
    '--radius': `${t.radius}px`,
  };

  const startStudy = () => { setSession('study'); };
  const finishStudy = (r) => { setResult(r); setSession('result'); };

  let content;
  if (mode === 'login') {
    content = <LoginScreen onLogin={() => setMode('app')} />;
  } else if (session === 'study') {
    content = <StudyScreen onExit={() => setSession('none')} onDone={finishStudy} />;
  } else if (session === 'result') {
    content = <ResultScreen result={result} onHome={() => { setSession('none'); setTab('home'); }} onAgain={() => setSession('study')} />;
  } else if (tab === 'home') {
    content = <HomeScreen onStart={startStudy} onTab={setTab} />;
  } else if (tab === 'learn') {
    content = <LearnScreen onStart={startStudy} />;
  } else if (tab === 'leaderboard') {
    content = <LeaderboardScreen />;
  } else {
    content = <ProfileScreen tweaks={t} />;
  }

  const showNav = mode === 'app' && session === 'none';

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <IOSDevice dark={t.dark}>
        <div className={`eq-app ${t.dark ? 'dark' : ''} ${t.motion ? '' : 'no-motion'}`} style={vars}>
          {content}
          {showNav && <BottomNav tab={tab} onTab={setTab} />}
        </div>
      </IOSDevice>

      <TweaksPanel title="Tweaks">
        <TweakSection label="Theme" />
        <TweakColor label="Accent" value={t.accent}
          options={Object.values(ACCENTS)}
          onChange={(v) => setTweak('accent', v)} />
        <TweakToggle label="Dark mode" value={t.dark} onChange={(v) => setTweak('dark', v)} />
        <TweakSection label="Shape & motion" />
        <TweakSlider label="Corner roundness" value={t.radius} min={12} max={34} step={2} unit="px"
          onChange={(v) => setTweak('radius', v)} />
        <TweakToggle label="Animations" value={t.motion} onChange={(v) => setTweak('motion', v)} />
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
