// Eduquest icon set — replaces emoji glyphs. Ported from the design handoff
// (design_handoff_student_redesign/design_files/app/icons.jsx) into a proper
// component instead of a window-global.
export default function Icon({ name, size = 24, style, className }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', style: { display: 'block', flex: 'none', ...style }, className }
  const W = 'var(--surface, #fff)'
  switch (name) {
    case 'flame': return <svg {...p}><path d="M12 2c0 0-6 6-6 11a6 6 0 0012 0c0-2-1-4-2-5 .3 1.5-.5 2.5-1.5 2.5-1.2 0-1.8-1-1.5-2C13.5 6.5 12 4 12 2z" fill="currentColor"/></svg>
    case 'star': return <svg {...p}><path d="M12 2l2.9 6.26L21.5 9l-5 4.87L17.8 21 12 17.27 6.2 21l1.3-7.13L2.5 9l6.6-.74L12 2z" fill="currentColor"/></svg>
    case 'trophy': return <svg {...p}><path d="M8 3h8v6a4 4 0 01-8 0V3z" fill="currentColor"/><path d="M8 5H5v2a3 3 0 003 3M16 5h3v2a3 3 0 01-3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M9 19h6M12 13v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
    case 'gem': return <svg {...p}><polygon points="12,2 19,9 12,22 5,9" fill="currentColor"/><polygon points="5,9 19,9 12,2" fill="#fff" fillOpacity="0.2"/></svg>
    case 'bolt': return <svg {...p}><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="currentColor"/></svg>
    case 'book': return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2"/><line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" strokeWidth="2"/><path d="M8.5 4v5l1.7-1.3L12 9V4" fill="currentColor"/></svg>
    case 'rocket': return <svg {...p}><path d="M12 2c3 2 5 6 5 10 0 2-1 4-2 5l-1-3h-4l-1 3c-1-1-2-3-2-5 0-4 2-8 5-10z" fill="currentColor"/><circle cx="12" cy="10" r="1.6" fill={W}/><path d="M9 15l-3 4 3-1z" fill="currentColor"/><path d="M15 15l3 4-3-1z" fill="currentColor"/></svg>
    case 'target': return <svg {...p}><circle cx="12" cy="12" r="9" fill="currentColor"/><circle cx="12" cy="12" r="5.5" fill={W}/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
    case 'lock': return <svg {...p}><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
    case 'crown': return <svg {...p}><path d="M3 18h18l-1.5-9-4 4-2.5-6-2.5 6-4-4L3 18z" fill="currentColor"/><rect x="3" y="18" width="18" height="2.4" rx="1" fill="currentColor"/></svg>
    case 'medal': return <svg {...p}><path d="M9 13l-3 7 3-1.5 2 2.5 1-6" fill="currentColor" opacity="0.85"/><path d="M15 13l3 7-3-1.5-2 2.5-1-6" fill="currentColor" opacity="0.85"/><circle cx="12" cy="9" r="7" fill="currentColor"/><circle cx="12" cy="9" r="3" fill="#fff" fillOpacity="0.35"/></svg>
    case 'bulb': return <svg {...p}><path d="M9 18h6v2a1 1 0 01-1 1h-4a1 1 0 01-1-1v-2z" fill="currentColor"/><path d="M12 2a7 7 0 00-4 12.7c.6.5 1 1.2 1 2.3h6c0-1.1.4-1.8 1-2.3A7 7 0 0012 2z" fill="currentColor"/></svg>
    case 'speaker': return <svg {...p}><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9a4 4 0 010 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M18.5 7a7 7 0 010 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.6"/></svg>
    case 'sparkle': return <svg {...p}><path d="M12 3c.6 3 2 4.4 5 5-3 .6-4.4 2-5 5-.6-3-2-4.4-5-5 3-.6 4.4-2 5-5z" fill="currentColor"/><circle cx="18.5" cy="6.5" r="1.4" fill="currentColor"/></svg>
    case 'check': return <svg {...p}><path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
    case 'hand': return <svg {...p}><path d="M8 22v-9a2 2 0 114 0v4M12 13v-6a2 2 0 114 0v6M16 13v-4a2 2 0 114 0v6a6 6 0 01-6 6H9a5 5 0 01-4-2l-2-3a1.5 1.5 0 012.4-1.8L8 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
    case 'house': return <svg {...p}><path d="M3 10.5L12 3l9 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 9.5V20h14V9.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2"/><path d="M9.5 20v-5.5h5V20" fill="none" stroke={W} strokeWidth="2"/></svg>
    case 'apple': return <svg {...p}><path d="M12 8c-3 0-5 2.2-5 6a7 7 0 007 7c1 0 1.6-.3 2-.3s1 .3 2 .3a6.8 6.8 0 004-1.8c-2.6-1-3.5-5-.8-7.2A5 5 0 0017 8c-1.8-.3-3 .6-4 .6S13.5 8 12 8z" fill="currentColor"/><path d="M13 8c0-2 1-3 2.5-3.3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
    case 'pin': return <svg {...p}><path d="M12 22s7-7.4 7-12.5A7 7 0 105 9.5C5 14.6 12 22 12 22z" fill="currentColor"/><circle cx="12" cy="9.5" r="2.6" fill={W}/></svg>
    case 'bus': return <svg {...p}><rect x="3" y="6" width="18" height="11" rx="2" fill="currentColor"/><rect x="5.5" y="8.5" width="4" height="3.5" rx="0.6" fill={W}/><rect x="10.5" y="8.5" width="4" height="3.5" rx="0.6" fill={W}/><rect x="15.5" y="8.5" width="3" height="3.5" rx="0.6" fill={W}/><circle cx="7" cy="18.5" r="1.6" fill="currentColor"/><circle cx="17" cy="18.5" r="1.6" fill="currentColor"/></svg>
    case 'bag': return <svg {...p}><path d="M6 8h12l1 12a2 2 0 01-2 2H7a2 2 0 01-2-2L6 8z" fill="currentColor"/><path d="M9 8V6a3 3 0 016 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
    case 'film': return <svg {...p}><rect x="3" y="8" width="18" height="12" rx="1.5" fill="currentColor"/><path d="M3 8l2-4h3l-2 4M9 8l2-4h3l-2 4M15 8l2-4h3l-2 4" fill="currentColor"/></svg>
    case 'megaphone': return <svg {...p}><path d="M3 10v4a1 1 0 001 1h2l8 4V5L6 9H4a1 1 0 00-1 1z" fill="currentColor"/><path d="M17 9a4 4 0 010 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
    case 'divide': return <svg {...p}><circle cx="12" cy="6.5" r="1.6" fill="currentColor"/><rect x="5" y="11" width="14" height="2.4" rx="1" fill="currentColor"/><circle cx="12" cy="17.5" r="1.6" fill="currentColor"/></svg>
    case 'flask': return <svg {...p}><path d="M10 3h4v5l5 9a2 2 0 01-1.8 3H6.8A2 2 0 015 17l5-9V3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M8.5 14h7" stroke="currentColor" strokeWidth="1.8"/><rect x="9" y="2" width="6" height="1.6" rx="0.5" fill="currentColor"/></svg>
    case 'scroll': return <svg {...p}><rect x="8" y="7" width="11" height="13" rx="2" fill="currentColor"/><path d="M6 4h11a2 2 0 012 2v1H8a2 2 0 00-2 2v11a2 2 0 01-2-2V6a2 2 0 012-2z" fill="currentColor" opacity="0.7"/><rect x="10.5" y="10" width="6" height="1.6" rx="0.8" fill={W}/><rect x="10.5" y="13.5" width="6" height="1.6" rx="0.8" fill={W}/></svg>
    case 'pencil': return <svg {...p}><path d="M4 20l1-5L16 4l4 4L9 19l-5 1z" fill="currentColor"/><path d="M14 6l4 4" stroke={W} strokeWidth="1.6"/></svg>
    case 'quiz': return <svg {...p}><circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M9.5 9.2a2.5 2.5 0 014.8.9c0 1.6-2.3 1.8-2.3 3.4" stroke={W} strokeWidth="1.7" fill="none" strokeLinecap="round"/><circle cx="12" cy="17" r="1.1" fill={W}/></svg>
    case 'owl': return <svg {...p}><path d="M7.5 5c-.6 1.4-.8 2.6-.6 3.6M16.5 5c.6 1.4.8 2.6.6 3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><ellipse cx="12" cy="13.5" rx="7.5" ry="7.8" fill="currentColor"/><circle cx="9.2" cy="12.5" r="3" fill={W}/><circle cx="14.8" cy="12.5" r="3" fill={W}/><circle cx="9.2" cy="12.5" r="1.5" fill="currentColor"/><circle cx="14.8" cy="12.5" r="1.5" fill="currentColor"/><path d="M12 14.5l-1.4 2h2.8L12 14.5z" fill="#FFB020"/></svg>
    // Data-driven icon fields (badges, subjects, task-type maps) sometimes
    // still hold a raw emoji for concepts with no matching SVG here (e.g. a
    // graduation cap) — render it through as plain text rather than
    // dropping the icon entirely.
    default: return name ? <span className={className} style={{ fontSize: size * 0.85, lineHeight: 1, ...style }}>{name}</span> : null
  }
}
