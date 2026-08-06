import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { TextLayer } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import styles from './PdfAnnotator.module.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const HIGHLIGHT_COLORS = ['#FFD400', '#7CE07C', '#FF9FC0', '#7EC8FF']
const MIN_ZOOM = 0.6
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25
const SAVE_DEBOUNCE_MS = 700
const SELECTION_COMMIT_DELAY_MS = 350

function storageKeyFor(url) {
  return `eq-pdf-annot:${url}`
}

function loadLocalAnnotations(url) {
  try {
    const raw = localStorage.getItem(storageKeyFor(url))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveLocalAnnotations(url, byPage) {
  try {
    localStorage.setItem(storageKeyFor(url), JSON.stringify(byPage))
  } catch {
    // storage full / unavailable — annotations just won't cache locally
  }
}

export default function PdfAnnotator({ url, name, onClose }) {
  const { currentUser } = useAuth()
  const studentId = currentUser?.id

  const isTouch = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches,
    []
  )

  const [status, setStatus] = useState('loading') // loading | ready | error
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [highlightColor, setHighlightColor] = useState(HIGHLIGHT_COLORS[0])
  const [byPage, setByPage] = useState({}) // { [page]: {color, rects:[{x,y,w,h}]}[] }, fractions of the page box
  const [zoom, setZoom] = useState(1)
  const [syncing, setSyncing] = useState(false)
  const [size, setSize] = useState({ w: 0, h: 0 }) // current rendered page box, CSS px — drives highlight overlay layout

  const pdfRef = useRef(null)
  const pageCanvasRef = useRef(null)
  const textLayerRef = useRef(null)
  const textLayerInstanceRef = useRef(null)
  const textLayerPageRef = useRef(null)
  const renderTokenRef = useRef(0)
  const saveTimerRef = useRef(null)
  const byPageRef = useRef(byPage)
  byPageRef.current = byPage
  const canvasWrapRef = useRef(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const selectionTimerRef = useRef(null)

  const flushRemoteSave = useCallback(async () => {
    if (!studentId) return
    clearTimeout(saveTimerRef.current)
    setSyncing(true)
    try {
      await supabase.from('pdf_annotations').upsert({
        student_id: studentId,
        pdf_url: url,
        by_page: byPageRef.current,
        updated_at: new Date().toISOString(),
      })
    } catch {
      // offline or transient failure — local copy already saved, will retry on next edit
    } finally {
      setSyncing(false)
    }
  }, [studentId, url])

  const scheduleRemoteSave = useCallback(() => {
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(flushRemoteSave, SAVE_DEBOUNCE_MS)
  }, [flushRemoteSave])

  // Load: paint the local cache immediately, then reconcile with the
  // synced copy from Supabase (server wins once it answers, so switching
  // devices always picks up the latest highlights).
  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setByPage(loadLocalAnnotations(url))
    textLayerInstanceRef.current?.cancel()
    textLayerInstanceRef.current = null
    textLayerPageRef.current = null

    pdfjsLib.getDocument({ url }).promise.then(async pdf => {
      if (cancelled) return
      pdfRef.current = pdf
      setNumPages(pdf.numPages)
      setStatus('ready')

      if (studentId) {
        const { data } = await supabase
          .from('pdf_annotations')
          .select('by_page')
          .eq('student_id', studentId)
          .eq('pdf_url', url)
          .maybeSingle()
        if (!cancelled && data?.by_page) {
          setByPage(data.by_page)
          saveLocalAnnotations(url, data.by_page)
        }
      }
    }).catch(() => {
      if (!cancelled) setStatus('error')
    })

    return () => { cancelled = true }
  }, [url, studentId])

  // Live sync: pick up highlights saved from another device for this PDF.
  useEffect(() => {
    if (!studentId) return
    const channel = supabase.channel(`pdf-annot-${studentId}-${btoa(url).slice(0, 24)}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'pdf_annotations',
        filter: `student_id=eq.${studentId}`,
      }, (payload) => {
        const row = payload.new
        if (!row || row.pdf_url !== url) return
        setByPage(row.by_page || {})
        saveLocalAnnotations(url, row.by_page || {})
      })
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [studentId, url])

  useEffect(() => () => clearTimeout(saveTimerRef.current), [])
  useEffect(() => {
    const flush = () => flushRemoteSave()
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('beforeunload', flush)
      flushRemoteSave()
    }
  }, [flushRemoteSave])

  const renderPage = useCallback(async () => {
    const pdf = pdfRef.current
    if (!pdf) return
    // renderPage is async and can overlap itself — React StrictMode's dev-mode
    // double-invoke, or a user clicking zoom rapidly, can fire a second call
    // before the first finishes. Without this token, both calls race to
    // rebuild the same text layer container and can leave it in a state that
    // doesn't match what's on screen (stale spans, wrong scale).
    const myToken = ++renderTokenRef.current
    const page = await pdf.getPage(pageNum)
    if (myToken !== renderTokenRef.current) return
    // Measure from canvasWrap (sized by the modal layout), not canvasStack —
    // canvasStack's width is derived from the canvas we're about to resize,
    // so on the very first render (canvas still at its 300px browser
    // default) that self-reference locks the fit scale onto 300px forever.
    const wrap = canvasWrapRef.current
    const wrapStyle = wrap ? window.getComputedStyle(wrap) : null
    const wrapPadding = wrapStyle ? parseFloat(wrapStyle.paddingLeft) + parseFloat(wrapStyle.paddingRight) : 0
    const containerWidth = wrap ? wrap.clientWidth - wrapPadding : 700
    const baseViewport = page.getViewport({ scale: 1 })
    const fitScale = Math.min(2.2, containerWidth / baseViewport.width)
    const scale = fitScale * zoom
    const viewport = page.getViewport({ scale })

    const canvas = pageCanvasRef.current
    const dpr = window.devicePixelRatio || 1
    canvas.width = viewport.width * dpr
    canvas.height = viewport.height * dpr
    canvas.style.width = `${viewport.width}px`
    canvas.style.height = `${viewport.height}px`

    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    await page.render({ canvasContext: ctx, viewport }).promise
    if (myToken !== renderTokenRef.current) return

    const textLayerDiv = textLayerRef.current
    textLayerDiv.style.width = `${viewport.width}px`
    textLayerDiv.style.height = `${viewport.height}px`
    textLayerDiv.style.setProperty('--scale-factor', scale)

    if (textLayerPageRef.current === pageNum && textLayerInstanceRef.current) {
      textLayerInstanceRef.current.update({ viewport })
    } else {
      textLayerInstanceRef.current?.cancel()
      textLayerDiv.replaceChildren()
      const textContent = await page.getTextContent()
      if (myToken !== renderTokenRef.current) return
      const layer = new TextLayer({ textContentSource: textContent, container: textLayerDiv, viewport })
      textLayerInstanceRef.current = layer
      textLayerPageRef.current = pageNum
      await layer.render()
      if (myToken !== renderTokenRef.current) return
    }

    setSize({ w: viewport.width, h: viewport.height })
  }, [pageNum, zoom])

  useEffect(() => {
    if (status === 'ready') renderPage()
  }, [status, pageNum, zoom, renderPage])

  useEffect(() => {
    const onResize = () => { if (status === 'ready') renderPage() }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [status, renderPage])

  // Two-finger pinch-to-zoom + pan. A single finger is left to the browser's
  // native text selection (long-press-and-drag) and native scroll.
  //
  // The touchmove listener is only attached while a second finger is
  // actually down, and detached the instant it lifts. A *permanently*
  // registered non-passive touchmove listener anywhere upstream of the text
  // layer makes mobile Safari (and some Android browsers) refuse to even
  // start native long-press text selection — it can't know in advance
  // whether the listener will preventDefault(), so it just declines to
  // start the selection gesture at all rather than risk a conflict, even
  // though the handler itself no-ops for single-finger touches.
  useEffect(() => {
    const wrap = canvasWrapRef.current
    if (!wrap) return
    let pinch = null

    const touchDist = (t0, t1) => Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY)
    const touchMid = (t0, t1) => ({ x: (t0.clientX + t1.clientX) / 2, y: (t0.clientY + t1.clientY) / 2 })

    const onTouchMove = (e) => {
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const [t0, t1] = e.touches
      const scale = touchDist(t0, t1) / pinch.startDist
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(pinch.startZoom * scale).toFixed(2)))
      const mid = touchMid(t0, t1)
      wrap.scrollLeft = pinch.startScrollLeft - (mid.x - pinch.startMid.x)
      wrap.scrollTop = pinch.startScrollTop - (mid.y - pinch.startMid.y)
      if (Math.abs(nextZoom - pinch.lastAppliedZoom) >= 0.03) {
        pinch.lastAppliedZoom = nextZoom
        setZoom(nextZoom)
      }
    }

    const endPinch = () => {
      pinch = null
      wrap.removeEventListener('touchmove', onTouchMove)
    }

    const onTouchStart = (e) => {
      if (e.touches.length !== 2) return
      const [t0, t1] = e.touches
      pinch = {
        startDist: touchDist(t0, t1),
        startZoom: zoomRef.current,
        startMid: touchMid(t0, t1),
        startScrollLeft: wrap.scrollLeft,
        startScrollTop: wrap.scrollTop,
        lastAppliedZoom: zoomRef.current,
      }
      wrap.addEventListener('touchmove', onTouchMove, { passive: false })
    }

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) endPinch()
    }

    wrap.addEventListener('touchstart', onTouchStart, { passive: true })
    wrap.addEventListener('touchend', onTouchEnd, { passive: true })
    wrap.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      wrap.removeEventListener('touchstart', onTouchStart)
      wrap.removeEventListener('touchmove', onTouchMove)
      wrap.removeEventListener('touchend', onTouchEnd)
      wrap.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])

  // Custom long-press-to-select for touch. Native long-press text selection
  // over pdf.js-style text layers (many tiny, transparent, absolutely
  // positioned spans) is a known, longstanding weak spot on mobile Safari —
  // it frequently never starts at all, independent of any listener conflict.
  // So on touch we don't depend on the OS's native gesture recognizer to
  // *start* a selection: we run our own long-press timer, hit-test the caret
  // position under the finger with caretRangeFromPoint, and seed a
  // word-level selection there with Selection.modify(). That's it — we do
  // NOT keep driving the Range on every subsequent touchmove. Once a real
  // Selection exists, iOS shows its own native selection handles and takes
  // over dragging/extending it perfectly well on its own; an earlier version
  // of this kept rebuilding the Range on every touchmove to manually extend
  // it, which fought with the native handle-drag gesture for control and
  // produced runaway "selects the whole page" results. selectionchange
  // (listened to below) picks up whatever the user does with the native
  // handles afterward, unchanged.
  useEffect(() => {
    if (!isTouch || status !== 'ready') return
    const layer = textLayerRef.current
    if (!layer) return

    const LONG_PRESS_MS = 400
    const MOVE_CANCEL_PX = 10

    let armTimer = null
    let pressPoint = null

    const caretRangeAt = (x, y) => {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y)
      if (document.caretPositionFromPoint) {
        const pos = document.caretPositionFromPoint(x, y)
        if (!pos) return null
        const r = document.createRange()
        r.setStart(pos.offsetNode, pos.offset)
        r.collapse(true)
        return r
      }
      return null
    }

    const armSelection = (x, y) => {
      const range = caretRangeAt(x, y)
      if (!range) return
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
      // Expand the collapsed caret to the enclosing word, then step back —
      // native selection handles take it from here.
      try {
        sel.modify('move', 'backward', 'word')
        sel.modify('extend', 'forward', 'word')
      } catch {
        // Selection.modify isn't supported — leave the collapsed caret;
        // the user can still drag out a selection with native handles.
      }
      navigator.vibrate?.(10)
    }

    const reset = () => {
      clearTimeout(armTimer)
      armTimer = null
      pressPoint = null
    }

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) { reset(); return }
      const t = e.touches[0]
      pressPoint = { x: t.clientX, y: t.clientY }
      clearTimeout(armTimer)
      armTimer = setTimeout(() => armSelection(t.clientX, t.clientY), LONG_PRESS_MS)
    }

    // Movement before the long-press threshold fires cancels the timer,
    // leaving the touch to fall through to native scroll — same as a real
    // press-and-hold-then-drag gesture requires holding still first.
    const onEarlyMove = (e) => {
      if (!pressPoint) return
      const t = e.touches[0]
      if (Math.hypot(t.clientX - pressPoint.x, t.clientY - pressPoint.y) > MOVE_CANCEL_PX) {
        clearTimeout(armTimer)
      }
    }

    layer.addEventListener('touchstart', onTouchStart, { passive: true })
    layer.addEventListener('touchmove', onEarlyMove, { passive: true })
    layer.addEventListener('touchend', reset, { passive: true })
    layer.addEventListener('touchcancel', reset, { passive: true })
    return () => {
      layer.removeEventListener('touchstart', onTouchStart)
      layer.removeEventListener('touchmove', onEarlyMove)
      layer.removeEventListener('touchend', reset)
      layer.removeEventListener('touchcancel', reset)
    }
  }, [isTouch, status, pageNum])

  const commitHighlights = useCallback((nextForPage) => {
    setByPage(prev => {
      const next = { ...prev, [pageNum]: nextForPage }
      saveLocalAnnotations(url, next)
      return next
    })
    scheduleRemoteSave()
  }, [pageNum, url, scheduleRemoteSave])

  // Turn a finished text selection into a highlight: any real text-selection
  // API (Adobe, Kami, Apple Books) works this way — select text, it snaps to
  // a highlight in the active color. selectionchange fires continuously while
  // dragging (mouse) or adjusting native handles (touch long-press), so this
  // debounces until the selection has been still for a beat.
  useEffect(() => {
    if (status !== 'ready') return

    const commitSelection = () => {
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return
      const container = textLayerRef.current
      const canvas = pageCanvasRef.current
      if (!container || !canvas) return
      const range = sel.getRangeAt(0)
      // commonAncestorContainer alone is too fragile — WebKit's double-click
      // word-selection can anchor a boundary point at a parent element (one
      // level above the text layer) using element+childIndex addressing even
      // though the selected text is entirely inside it, which bubbles the
      // commonAncestorContainer up past our container. Checking start/end
      // individually catches that: at least one of them is reliably the real
      // text node the selection actually touched.
      const inLayer = container.contains(range.commonAncestorContainer)
        || container.contains(range.startContainer)
        || container.contains(range.endContainer)
      if (!inLayer) return

      const canvasRect = canvas.getBoundingClientRect()
      const rects = Array.from(range.getClientRects())
        .filter(r => r.width > 0.5 && r.height > 0.5)
        .map(r => ({
          x: (r.left - canvasRect.left) / canvasRect.width,
          y: (r.top - canvasRect.top) / canvasRect.height,
          w: r.width / canvasRect.width,
          h: r.height / canvasRect.height,
        }))
      sel.removeAllRanges()
      if (!rects.length) return

      const nextForPage = [...(byPageRef.current[pageNum] || []), { color: highlightColor, rects }]
      commitHighlights(nextForPage)
    }

    const onSelectionChange = () => {
      clearTimeout(selectionTimerRef.current)
      selectionTimerRef.current = setTimeout(commitSelection, SELECTION_COMMIT_DELAY_MS)
    }

    document.addEventListener('selectionchange', onSelectionChange)
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange)
      clearTimeout(selectionTimerRef.current)
    }
  }, [status, pageNum, highlightColor, commitHighlights])

  const removeHighlight = (index) => {
    const list = byPage[pageNum] || []
    commitHighlights(list.filter((_, i) => i !== index))
  }

  const undo = () => {
    const list = byPage[pageNum] || []
    if (!list.length) return
    commitHighlights(list.slice(0, -1))
  }

  const clearPage = () => {
    if (!(byPage[pageNum] || []).length) return
    commitHighlights([])
  }

  const zoomIn = () => setZoom(z => Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2)))
  const zoomOut = () => setZoom(z => Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2)))
  const zoomReset = () => setZoom(1)

  const pageHighlights = byPage[pageNum] || []

  return (
    <div className={`${styles.overlay} ${isTouch ? styles.overlayTouch : ''}`} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.sheet}>
        <div className={styles.topBar}>
          <div className={styles.titleBlock}>
            <span className={styles.pdfIcon}>📄</span>
            <span className={styles.titleText}>{name}</span>
            {syncing && <span className={styles.syncBadge} title="Syncing highlights…">⟳</span>}
          </div>
          <div className={styles.topActions}>
            <a href={url} target="_blank" rel="noreferrer" className={styles.linkBtn}>Open original ↗</a>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.colorGroup}>
            {HIGHLIGHT_COLORS.map(c => (
              <button
                key={c}
                className={`${styles.swatch} ${highlightColor === c ? styles.swatchActive : ''}`}
                style={{ background: c }}
                onClick={() => setHighlightColor(c)}
                aria-label={`Highlight color ${c}`}
                title="Select text to highlight it in this color"
              />
            ))}
          </div>

          <div className={styles.toolGroup}>
            <button className={styles.toolBtn} onClick={undo} disabled={!pageHighlights.length} title="Undo last highlight">↩️</button>
            <button className={styles.toolBtn} onClick={clearPage} disabled={!pageHighlights.length} title="Clear all highlights on this page">🗑️</button>
          </div>

          <div className={styles.toolGroup}>
            <button className={styles.toolBtn} onClick={zoomOut} disabled={zoom <= MIN_ZOOM} title="Zoom out">−</button>
            <button className={styles.zoomLabel} onClick={zoomReset} title="Reset zoom">{Math.round(zoom * 100)}%</button>
            <button className={styles.toolBtn} onClick={zoomIn} disabled={zoom >= MAX_ZOOM} title="Zoom in">+</button>
          </div>

          <span className={styles.hint}>
            {isTouch ? 'Press and hold text, then drag to highlight' : 'Click and drag over text to highlight it'}
          </span>
        </div>

        <div className={styles.canvasWrap} ref={canvasWrapRef}>
          {status === 'loading' && <div className={styles.state}>Loading PDF…</div>}
          {status === 'error' && (
            <div className={styles.state}>
              Couldn't load the PDF here.<br />
              <a href={url} target="_blank" rel="noreferrer" className={styles.linkBtn}>Open it in a new tab ↗</a>
            </div>
          )}
          <div className={styles.canvasStack} style={{ display: status === 'ready' ? 'block' : 'none' }}>
            <canvas ref={pageCanvasRef} className={styles.pageCanvas} />
            <div ref={textLayerRef} className={styles.textLayer} />
            {/* Highlight rects must be the topmost layer — they only opt into
                pointer-events individually, so clicking one to remove it needs
                to reliably win over the (also-interactive) text spans beneath,
                not depend on the click landing in a gap between letters. */}
            <div className={styles.highlightLayer}>
              {pageHighlights.map((h, i) => (
                h.rects.map((r, j) => (
                  <div
                    key={`${i}-${j}`}
                    className={styles.highlightRect}
                    style={{
                      left: r.x * size.w, top: r.y * size.h,
                      width: r.w * size.w, height: r.h * size.h,
                      backgroundColor: h.color,
                    }}
                    onClick={() => removeHighlight(i)}
                    title="Tap to remove"
                  />
                ))
              ))}
            </div>
          </div>
        </div>

        {status === 'ready' && numPages > 1 && (
          <div className={styles.pager}>
            <button className={styles.pagerBtn} disabled={pageNum <= 1} onClick={() => setPageNum(p => p - 1)}>← Prev</button>
            <span className={styles.pageLabel}>Page {pageNum} of {numPages}</span>
            <button className={styles.pagerBtn} disabled={pageNum >= numPages} onClick={() => setPageNum(p => p + 1)}>Next →</button>
          </div>
        )}
      </div>
    </div>
  )
}
