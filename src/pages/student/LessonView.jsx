import { useState, lazy, Suspense } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import AiTeacher from '../../components/ai/AiTeacher.jsx'
import Icon from '../../components/icons/Icon.jsx'
import styles from './LessonView.module.css'

// pdfjs-dist is ~150KB gzipped — load it only when a student actually opens
// a PDF, not on every lesson page visit.
const PdfAnnotator = lazy(() => import('../../components/pdf/PdfAnnotator.jsx'))

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/

function extractYoutubeId(url) {
  if (!url) return null
  try {
    const u = new URL(url)
    let id = null
    if (u.hostname === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
    else if (u.hostname.includes('youtube.com')) id = u.searchParams.get('v')
    return id && YOUTUBE_ID_RE.test(id) ? id : null
  } catch { return null }
}

export default function LessonView() {
  const { moduleId, lessonId } = useParams()
  const { getLessons, getDeck } = useData()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [activePdf, setActivePdf] = useState(null)

  const lesson = getLessons().find(l => l.id === lessonId)
  if (!lesson) {
    return (
      <div className="eq">
        <div className="eq-pad">
          <div className={styles.notFound}>{t('lesson.notFound')}</div>
        </div>
      </div>
    )
  }

  const deck = lesson.deckId ? getDeck(lesson.deckId) : null
  const youtubeId = extractYoutubeId(lesson.youtube_url)
  const pdfs = lesson.pdf_attachments || []
  const hasSidebar = Boolean(deck) || pdfs.length > 0

  const paragraphs = (lesson.content || '').split('\n').filter(Boolean)

  return (
    <div className="eq">
      <div className={`${styles.wrap} eq-stagger`}>
        <button className={`eq-chip ${styles.back}`} onClick={() => navigate(`/modules/${moduleId}`)}>
          {t('lesson.module')}
        </button>
        <h1 className={styles.pageTitle}>{lesson.title}</h1>

        <div className={hasSidebar ? styles.layout : undefined}>
          <div className={styles.main}>
            {/* Lesson content */}
            <div className={`eq-card ${styles.content}`}>
              {paragraphs.map((p, i) => {
                if (p.startsWith('**') && p.endsWith('**')) {
                  return <h3 key={i} className={styles.heading}>{p.slice(2, -2)}</h3>
                }
                if (p.startsWith('- ')) {
                  return <li key={i} className={styles.li}>{p.slice(2)}</li>
                }
                return <p key={i} className={styles.para}>{p}</p>
              })}
            </div>

            <AiTeacher lessonTitle={lesson.title} lessonContent={lesson.content} />
          </div>

          {hasSidebar && (
            <aside className={styles.sidebar}>
              {/* Practice deck — the primary action, so it leads the sidebar
                  and (via DOM order) comes before the video on mobile too. */}
              {deck && (
                <div className={`eq-card ${styles.practiceCard}`}>
                  <div className={styles.practiceInfo}>
                    <span className={styles.practiceTile}><Icon name="book" size={24} /></span>
                    <div className={styles.practiceText}>
                      <div className={styles.practiceTitle}>{t('lesson.practiceDeck', { title: deck.title })}</div>
                      <div className={styles.practiceCount}>{t('lesson.cardsCount', { n: (deck.cards || []).length })}</div>
                    </div>
                  </div>
                  <button
                    className="eq-btn"
                    onClick={() => navigate(`/study/${deck.id}?from=/modules/${moduleId}/lessons/${lessonId}`)}
                  >
                    {t('lesson.studyDeck')}
                  </button>
                </div>
              )}

              {/* PDF materials */}
              {pdfs.length > 0 && (
                <div className={styles.pdfSection}>
                  <h3 className={styles.sectionTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="scroll" size={18} /> {t('lesson.materials')}</h3>
                  <div className={styles.pdfList}>
                    {pdfs.map(p => (
                      <button
                        key={p.url}
                        type="button"
                        onClick={() => setActivePdf(p)}
                        className={`eq-card eq-tap ${styles.pdfLink}`}
                      >
                        <span className={styles.pdfTile}><Icon name="scroll" size={20} /></span>
                        <span className={styles.pdfName}>{p.name}</span>
                        <span className={styles.pdfDownload}>{t('lesson.open')}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>

        {/* YouTube embed — full width below the content/sidebar grid rather
            than squeezed into the narrower main column, which used to leave
            a large unused gutter beside it on desktop once the (naturally
            shorter) sidebar ran out of content above. */}
        {youtubeId && (
          <div className={styles.videoSection}>
            <h3 className={styles.sectionTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="film" size={18} /> {t('lesson.video')}</h3>
            <div className={styles.videoWrapper}>
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}`}
                title={lesson.title}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className={styles.videoFrame}
              />
            </div>
          </div>
        )}
      </div>

      {activePdf && (
        <Suspense fallback={
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(43,37,71,0.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          }}>
            <div style={{ background: 'var(--surface)', borderRadius: 'var(--r-lg)', padding: '24px 32px', fontWeight: 700, color: 'var(--ink-2)' }}>
              Loading PDF viewer…
            </div>
          </div>
        }>
          <PdfAnnotator url={activePdf.url} name={activePdf.name} onClose={() => setActivePdf(null)} />
        </Suspense>
      )}
    </div>
  )
}
