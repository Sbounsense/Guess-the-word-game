/* Eduquest — Study session game + Result celebration */
const { useState: useStateS, useMemo: useMemoS, useEffect: useEffectS } = React;

const LETTERS = ['A', 'B', 'C', 'D'];

function buildQuestions(deck) {
  const terms = deck.cards.map(c => c.term);
  return deck.cards.map(card => {
    const distractors = terms.filter(t => t !== card.term).sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [card.term, ...distractors].sort(() => Math.random() - 0.5);
    return { ...card, options };
  });
}

function StudyScreen({ onExit, onDone }) {
  const deck = window.EQ_DATA.deck;
  const questions = useMemoS(() => buildQuestions(deck), []);
  const [i, setI] = useStateS(0);
  const [selected, setSelected] = useStateS(null);
  const [checked, setChecked] = useStateS(false);
  const [flipped, setFlipped] = useStateS(false);
  const [combo, setCombo] = useStateS(0);
  const [correctCount, setCorrectCount] = useStateS(0);
  const [xp, setXp] = useStateS(0);
  const [showXp, setShowXp] = useStateS(0);

  const q = questions[i];
  const isCorrect = checked && selected === q.term;
  const progress = (i / questions.length) * 100;

  const speak = (text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en'; utt.rate = 0.9;
    window.speechSynthesis.speak(utt);
  };

  const onCheck = () => {
    if (selected == null) return;
    setChecked(true);
    if (selected === q.term) {
      const gained = 10 + Math.min(combo, 5) * 2;
      setXp(x => x + gained);
      setShowXp(gained);
      setCombo(c => c + 1);
      setCorrectCount(c => c + 1);
      setTimeout(() => setShowXp(0), 900);
    } else {
      setCombo(0);
    }
  };

  const onContinue = () => {
    if (i + 1 >= questions.length) {
      onDone({ xp, correct: correctCount, total: questions.length });
      return;
    }
    setI(i + 1);
    setSelected(null);
    setChecked(false);
    setFlipped(false);
  };

  const optState = (opt) => {
    if (!checked) return selected === opt ? 'sel' : '';
    if (opt === q.term) return 'right';
    if (opt === selected) return 'wrong';
    return 'dim';
  };
  const styleFor = {
    '':      { border: '2px solid var(--line-strong)', background: 'var(--surface)', color: 'var(--ink)' },
    sel:     { border: '2px solid var(--primary)', background: 'var(--primary-soft)', color: 'var(--primary)' },
    right:   { border: '2px solid var(--success)', background: 'var(--success-soft)', color: 'var(--success-deep)' },
    wrong:   { border: '2px solid var(--error)', background: 'var(--error-soft)', color: 'var(--error)' },
    dim:     { border: '2px solid var(--line)', background: 'var(--surface)', color: 'var(--ink-3)', opacity: 0.6 },
  };
  const letterStyle = {
    '':      { background: 'var(--surface-3)', color: 'var(--ink-2)' },
    sel:     { background: 'var(--primary)', color: '#fff' },
    right:   { background: 'var(--success)', color: '#fff' },
    wrong:   { background: 'var(--error)', color: '#fff' },
    dim:     { background: 'var(--surface-3)', color: 'var(--ink-3)' },
  };

  return (
    <div className="eq-scroll" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* top bar */}
      <div style={{ padding: '58px 18px 10px', display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
        <button onClick={onExit} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 26, color: 'var(--ink-3)', lineHeight: 1, padding: 0 }}>✕</button>
        <div className="eq-track" style={{ flex: 1 }}>
          <div className="eq-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="display" style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700, color: combo > 1 ? 'var(--streak)' : 'var(--ink-3)', minWidth: 44, justifyContent: 'flex-end' }}>
          <span className={combo > 1 ? 'eq-flame' : ''} style={{ animation: combo > 1 ? 'eq-flame .6s ease' : 'none' }}>🔥</span> {combo}
        </div>
      </div>

      {/* question body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 20px 20px', display: 'flex', flexDirection: 'column' }}>
        <div className="eq-eyebrow" style={{ color: deck.color }}>{deck.emoji} {deck.title} · {i + 1} of {questions.length}</div>
        <h2 style={{ fontSize: '1.35rem', margin: '8px 0 4px', lineHeight: 1.2 }}>Which word means…</h2>

        {/* prompt card (flippable) */}
        <div className="eq-card eq-tap" onClick={() => !checked && setFlipped(f => !f)}
          style={{ padding: '22px 20px', margin: '14px 0 18px', textAlign: 'center', position: 'relative', minHeight: 118, display: 'grid', placeItems: 'center', borderColor: 'var(--line)' }}>
          {!flipped ? (
            <div>
              <p style={{ fontSize: '1.18rem', fontWeight: 700, color: 'var(--ink)', lineHeight: 1.35 }}>“{q.definition}”</p>
              <button onClick={(e) => { e.stopPropagation(); speak(q.term); }} className="eq-chip" style={{ marginTop: 14, background: 'var(--primary-soft)', color: 'var(--primary)' }}>🔊 Hear the word</button>
            </div>
          ) : (
            <div className="eq-pop">
              <div className="eq-eyebrow" style={{ color: 'var(--gold)' }}>💡 Hint</div>
              <p style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: 8, color: 'var(--ink)' }}>{q.hint}</p>
            </div>
          )}
          <span className="eq-muted" style={{ position: 'absolute', bottom: 8, right: 12, fontSize: '0.68rem', fontWeight: 700 }}>{flipped ? 'tap to flip back' : 'tap for a hint'}</span>
        </div>

        {/* options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {q.options.map((opt, k) => {
            const st = optState(opt);
            return (
              <button key={opt} disabled={checked} onClick={() => setSelected(opt)}
                style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '14px 15px', borderRadius: 'var(--r)', cursor: checked ? 'default' : 'pointer', textAlign: 'left', fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '1.04rem', transition: 'all .15s ease', ...styleFor[st] }}>
                <span style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', fontSize: '0.85rem', fontWeight: 700, flex: 'none', transition: 'all .15s ease', ...letterStyle[st] }}>
                  {st === 'right' ? '✓' : st === 'wrong' ? '✕' : LETTERS[k]}
                </span>
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* XP float */}
      {showXp > 0 && (
        <div style={{ position: 'absolute', left: '50%', bottom: 150, transform: 'translateX(-50%)', zIndex: 50, pointerEvents: 'none' }}>
          <span className="display" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--success)', animation: 'eq-xp-pop 0.9s ease forwards', display: 'inline-block' }}>+{showXp} XP</span>
        </div>
      )}

      {/* feedback footer */}
      <div style={{ flex: 'none', padding: '18px 18px calc(18px + env(safe-area-inset-bottom, 22px))', background: checked ? (isCorrect ? 'var(--success-soft)' : 'var(--error-soft)') : 'var(--surface)', borderTop: '1px solid var(--line)', transition: 'background .2s ease', position: 'relative', zIndex: 30 }}>
        {checked && (
          <div className="eq-rise" style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 16 }}>
            <div style={{ width: 38, height: 38, borderRadius: '50%', background: isCorrect ? 'var(--success)' : 'var(--error)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 20, flex: 'none' }}>{isCorrect ? '✓' : '✕'}</div>
            <div>
              <div className="display" style={{ fontWeight: 700, fontSize: '1.05rem', color: isCorrect ? 'var(--success-deep)' : 'var(--error)' }}>{isCorrect ? 'Nice work!' : 'Not quite'}</div>
              <div style={{ fontSize: '0.84rem', color: isCorrect ? 'var(--success-deep)' : 'var(--error)', fontWeight: 600 }}>{isCorrect ? `+${10 + Math.min(combo - 1, 5) * 2} XP earned` : `Answer: ${q.term}`}</div>
            </div>
          </div>
        )}
        {!checked
          ? <button className="eq-btn" disabled={selected == null} onClick={onCheck}>Check</button>
          : <button className={`eq-btn ${isCorrect ? 'success' : ''}`} onClick={onContinue}>{i + 1 >= questions.length ? 'Finish' : 'Continue'}</button>}
      </div>
    </div>
  );
}

function ResultScreen({ result, onHome, onAgain }) {
  const acc = Math.round((result.correct / result.total) * 100);
  const perfect = acc === 100;
  return (
    <div className="eq-scroll" style={{ position: 'relative' }}>
      <Confetti run={true} count={perfect ? 90 : 60} />
      <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: '70px 26px 40px', textAlign: 'center' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="eq-pop" style={{ fontSize: 96, lineHeight: 1, filter: 'drop-shadow(0 16px 24px rgba(124,92,252,0.35))' }}>{perfect ? '🏆' : '🎉'}</div>
          <div className="eq-eyebrow eq-rise" style={{ color: 'var(--primary)', marginTop: 14 }}>Lesson complete</div>
          <h1 className="eq-rise" style={{ fontSize: '2.1rem', marginTop: 6 }}>{perfect ? 'Perfect score!' : 'Great job, Aziza!'}</h1>
          <p className="eq-muted eq-rise" style={{ fontSize: '1rem', marginTop: 6, maxWidth: 260 }}>
            You're {window.EQ_DATA.daily.goal - 1 <= result.total ? 'crushing your daily goal' : 'on a roll'} — keep that streak alive 🔥
          </p>

          {/* result stats */}
          <div className="eq-rise" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 11, width: '100%', marginTop: 26 }}>
            {[
              { label: 'XP earned', value: <CountUp to={result.xp} prefix="+" dur={1100} />, color: 'var(--gold)', soft: 'var(--gold-soft)', emoji: '⭐' },
              { label: 'Accuracy', value: `${acc}%`, color: 'var(--success)', soft: 'var(--success-soft)', emoji: '🎯' },
              { label: 'Correct', value: `${result.correct}/${result.total}`, color: 'var(--sky)', soft: 'var(--sky-soft)', emoji: '✅' },
            ].map(s => (
              <div key={s.label} className="eq-card" style={{ padding: '15px 8px', border: 'none' }}>
                <div style={{ width: 38, height: 38, borderRadius: 12, background: s.soft, display: 'grid', placeItems: 'center', fontSize: 19, margin: '0 auto 9px' }}>{s.emoji}</div>
                <div className="display" style={{ fontSize: '1.25rem', fontWeight: 700, color: s.color }}>{s.value}</div>
                <div className="eq-muted" style={{ fontSize: '0.66rem', fontWeight: 700, marginTop: 1 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 11, marginTop: 26 }}>
          <button className="eq-btn success" onClick={onHome}>Claim {result.xp} XP →</button>
          <button className="eq-btn ghost" onClick={onAgain}>Practice again</button>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { StudyScreen, ResultScreen });
