import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../context/AuthContext.jsx'
import styles from './PdfAnnotator.module.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const PEN_COLORS = ['#2B2547', '#F0556B', '#2BA6FF', '#1FB585']
const ERASE_RADIUS = 0.02 // fraction of canvas diagonal counted as an eraser hit
const MIN_ZOOM = 0.6
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25
const SAVE_DEBOUNCE_MS = 700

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
  const [tool, setTool] = useState(isTouch ? 'highlighter' : 'pen') // pen | highlighter | eraser
  const [penColor, setPenColor] = useState(PEN_COLORS[0])
  const [byPage, setByPage] = useState({}) // { [page]: stroke[] }, points are fractions (0..1)
  const [zoom, setZoom] = useState(1)
  const [syncing, setSyncing] = useState(false)

  const pdfRef = useRef(null)
  const pageCanvasRef = useRef(null)
  const drawCanvasRef = useRef(null)
  const drawingRef = useRef(null) // in-progress stroke while pointer is down
  const sizeRef = useRef({ w: 0, h: 0 })
  const saveTimerRef = useRef(null)
  const byPageRef = useRef(byPage)
  byPageRef.current = byPage
  const canvasWrapRef = useRef(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom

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
  // devices always picks up the latest annotations).
  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setByPage(loadLocalAnnotations(url))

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

  // Live sync: pick up annotations saved from another device for this PDF.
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

  const redrawAnnotations = useCallback(() => {
    const canvas = drawCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const { w, h } = sizeRef.current
    ctx.clearRect(0, 0, w, h)
    const strokes = byPage[pageNum] || []
    for (const s of strokes) drawStroke(ctx, s, w, h)
  }, [byPage, pageNum])

  const renderPage = useCallback(async () => {
    const pdf = pdfRef.current
    if (!pdf) return
    const page = await pdf.getPage(pageNum)
    const container = pageCanvasRef.current?.parentElement
    const containerWidth = container ? container.clientWidth : 700
    const baseViewport = page.getViewport({ scale: 1 })
    const fitScale = Math.min(2.2, containerWidth / baseViewport.width)
    const viewport = page.getViewport({ scale: fitScale * zoom })

    const canvas = pageCanvasRef.current
    const draw = drawCanvasRef.current
    const dpr = window.devicePixelRatio || 1
    for (const c of [canvas, draw]) {
      c.width = viewport.width * dpr
      c.height = viewport.height * dpr
      c.style.width = `${viewport.width}px`
      c.style.height = `${viewport.height}px`
    }
    sizeRef.current = { w: viewport.width, h: viewport.height }

    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    await page.render({ canvasContext: ctx, viewport }).promise

    const dctx = draw.getContext('2d')
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    redrawAnnotations()
  }, [pageNum, zoom, redrawAnnotations])

  useEffect(() => {
    if (status === 'ready') renderPage()
  }, [status, pageNum, zoom, renderPage])

  useEffect(() => {
    redrawAnnotations()
  }, [byPage, redrawAnnotations])

  useEffect(() => {
    const onResize = () => { if (status === 'ready') renderPage() }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [status, renderPage])

  // Two-finger pinch-to-zoom + pan — single finger is reserved for drawing,
  // so panning a zoomed-in page on touch needs its own gesture channel.
  useEffect(() => {
    const wrap = canvasWrapRef.current
    if (!wrap) return
    let pinch = null

    const touchDist = (t0, t1) => Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY)
    const touchMid = (t0, t1) => ({ x: (t0.clientX + t1.clientX) / 2, y: (t0.clientY + t1.clientY) / 2 })

    const onTouchStart = (e) => {
      if (e.touches.length !== 2) return
      drawingRef.current = null // cancel any single-finger stroke in progress
      const [t0, t1] = e.touches
      pinch = {
        startDist: touchDist(t0, t1),
        startZoom: zoomRef.current,
        startMid: touchMid(t0, t1),
        startScrollLeft: wrap.scrollLeft,
        startScrollTop: wrap.scrollTop,
        lastAppliedZoom: zoomRef.current,
      }
    }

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

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) pinch = null
    }

    wrap.addEventListener('touchstart', onTouchStart, { passive: true })
    wrap.addEventListener('touchmove', onTouchMove, { passive: false })
    wrap.addEventListener('touchend', onTouchEnd, { passive: true })
    wrap.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      wrap.removeEventListener('touchstart', onTouchStart)
      wrap.removeEventListener('touchmove', onTouchMove)
      wrap.removeEventListener('touchend', onTouchEnd)
      wrap.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])

  const pointFromEvent = (e) => {
    const rect = drawCanvasRef.current.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    }
  }

  const commitStrokes = (nextForPage) => {
    setByPage(prev => {
      const next = { ...prev, [pageNum]: nextForPage }
      saveLocalAnnotations(url, next)
      return next
    })
    scheduleRemoteSave()
  }

  const handlePointerDown = (e) => {
    if (status !== 'ready') return
    drawCanvasRef.current.setPointerCapture(e.pointerId)
    const pt = pointFromEvent(e)
    if (tool === 'eraser') {
      drawingRef.current = { erasing: true }
      eraseAt(pt)
      return
    }
    drawingRef.current = {
      tool,
      color: tool === 'highlighter' ? '#FFD400' : penColor,
      width: tool === 'highlighter' ? 0.022 : 0.006,
      points: [pt],
    }
    paintLiveSegment(pt, pt)
  }

  const handlePointerMove = (e) => {
    if (!drawingRef.current || status !== 'ready') return
    const pt = pointFromEvent(e)
    if (drawingRef.current.erasing) { eraseAt(pt); return }
    const stroke = drawingRef.current
    const prev = stroke.points[stroke.points.length - 1]
    stroke.points.push(pt)
    paintLiveSegment(prev, pt, stroke)
  }

  const handlePointerUp = () => {
    const stroke = drawingRef.current
    drawingRef.current = null
    if (!stroke || stroke.erasing) return
    if (stroke.points.length < 2) stroke.points.push({ ...stroke.points[0] })
    const nextForPage = [...(byPage[pageNum] || []), stroke]
    commitStrokes(nextForPage)
  }

  const paintLiveSegment = (from, to, strokeMeta) => {
    const ctx = drawCanvasRef.current.getContext('2d')
    const { w, h } = sizeRef.current
    const meta = strokeMeta || drawingRef.current
    applyStrokeStyle(ctx, meta, w, h)
    ctx.beginPath()
    ctx.moveTo(from.x * w, from.y * h)
    ctx.lineTo(to.x * w, to.y * h)
    ctx.stroke()
  }

  const eraseAt = (pt) => {
    const strokes = byPage[pageNum] || []
    const remaining = strokes.filter(s => !strokeNearPoint(s, pt))
    if (remaining.length !== strokes.length) commitStrokes(remaining)
  }

  const undo = () => {
    const strokes = byPage[pageNum] || []
    if (!strokes.length) return
    commitStrokes(strokes.slice(0, -1))
  }

  const clearPage = () => {
    if (!(byPage[pageNum] || []).length) return
    commitStrokes([])
  }

  const zoomIn = () => setZoom(z => Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2)))
  const zoomOut = () => setZoom(z => Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2)))
  const zoomReset = () => setZoom(1)

  return (
    <div className={`${styles.overlay} ${isTouch ? styles.overlayTouch : ''}`} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.sheet}>
        <div className={styles.topBar}>
          <div className={styles.titleBlock}>
            <span className={styles.pdfIcon}>📄</span>
            <span className={styles.titleText}>{name}</span>
            {syncing && <span className={styles.syncBadge} title="Syncing annotations…">⟳</span>}
          </div>
          <div className={styles.topActions}>
            <a href={url} target="_blank" rel="noreferrer" className={styles.linkBtn}>Open original ↗</a>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolGroup}>
            {!isTouch && (
              <button
                className={`${styles.toolBtn} ${tool === 'pen' ? styles.toolBtnActive : ''}`}
                onClick={() => setTool('pen')} title="Pen"
              >✏️</button>
            )}
            <button
              className={`${styles.toolBtn} ${tool === 'highlighter' ? styles.toolBtnActive : ''}`}
              onClick={() => setTool('highlighter')} title="Highlighter"
            >🖍️</button>
            {!isTouch && (
              <button
                className={`${styles.toolBtn} ${tool === 'eraser' ? styles.toolBtnActive : ''}`}
                onClick={() => setTool('eraser')} title="Eraser"
              >🧽</button>
            )}
          </div>

          {!isTouch && tool === 'pen' && (
            <div className={styles.colorGroup}>
              {PEN_COLORS.map(c => (
                <button
                  key={c}
                  className={`${styles.swatch} ${penColor === c ? styles.swatchActive : ''}`}
                  style={{ background: c }}
                  onClick={() => setPenColor(c)}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          )}

          <div className={styles.toolGroup}>
            <button className={styles.toolBtn} onClick={undo} title="Undo last stroke">↩️</button>
            <button className={styles.toolBtn} onClick={clearPage} title="Clear page">🗑️</button>
          </div>

          <div className={styles.toolGroup}>
            <button className={styles.toolBtn} onClick={zoomOut} disabled={zoom <= MIN_ZOOM} title="Zoom out">−</button>
            <button className={styles.zoomLabel} onClick={zoomReset} title="Reset zoom">{Math.round(zoom * 100)}%</button>
            <button className={styles.toolBtn} onClick={zoomIn} disabled={zoom >= MAX_ZOOM} title="Zoom in">+</button>
          </div>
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
            <canvas
              ref={drawCanvasRef}
              className={styles.drawCanvas}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            />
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

function applyStrokeStyle(ctx, meta, w, h) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = meta.width * w
  ctx.strokeStyle = meta.color
  if (meta.tool === 'highlighter') {
    ctx.globalAlpha = 0.4
    ctx.globalCompositeOperation = 'multiply'
  } else {
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

function drawStroke(ctx, stroke, w, h) {
  if (!stroke.points.length) return
  applyStrokeStyle(ctx, stroke, w, h)
  ctx.beginPath()
  ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h)
  for (const p of stroke.points.slice(1)) ctx.lineTo(p.x * w, p.y * h)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function strokeNearPoint(stroke, pt) {
  return stroke.points.some(p => Math.hypot(p.x - pt.x, p.y - pt.y) < ERASE_RADIUS)
}
