import { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import styles from './PdfAnnotator.module.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const PEN_COLORS = ['#2B2547', '#F0556B', '#2BA6FF', '#1FB585']
const ERASE_RADIUS = 0.02 // fraction of canvas diagonal counted as an eraser hit

function storageKeyFor(url) {
  return `eq-pdf-annot:${url}`
}

function loadAnnotations(url) {
  try {
    const raw = localStorage.getItem(storageKeyFor(url))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveAnnotations(url, byPage) {
  try {
    localStorage.setItem(storageKeyFor(url), JSON.stringify(byPage))
  } catch {
    // storage full / unavailable — annotations just won't persist across reloads
  }
}

export default function PdfAnnotator({ url, name, onClose }) {
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [tool, setTool] = useState('pen') // pen | highlighter | eraser
  const [penColor, setPenColor] = useState(PEN_COLORS[0])
  const [byPage, setByPage] = useState({}) // { [page]: stroke[] }, points are fractions (0..1)

  const pdfRef = useRef(null)
  const pageCanvasRef = useRef(null)
  const drawCanvasRef = useRef(null)
  const drawingRef = useRef(null) // in-progress stroke while pointer is down
  const sizeRef = useRef({ w: 0, h: 0 })

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    pdfjsLib.getDocument({ url }).promise.then(pdf => {
      if (cancelled) return
      pdfRef.current = pdf
      setNumPages(pdf.numPages)
      setByPage(loadAnnotations(url))
      setStatus('ready')
    }).catch(() => {
      if (!cancelled) setStatus('error')
    })
    return () => { cancelled = true }
  }, [url])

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
    const scale = Math.min(2.2, containerWidth / baseViewport.width)
    const viewport = page.getViewport({ scale })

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
  }, [pageNum, redrawAnnotations])

  useEffect(() => {
    if (status === 'ready') renderPage()
  }, [status, pageNum, renderPage])

  useEffect(() => {
    redrawAnnotations()
  }, [byPage, redrawAnnotations])

  useEffect(() => {
    const onResize = () => { if (status === 'ready') renderPage() }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [status, renderPage])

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
      saveAnnotations(url, next)
      return next
    })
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

  return (
    <div className={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.sheet}>
        <div className={styles.topBar}>
          <div className={styles.titleBlock}>
            <span className={styles.pdfIcon}>📄</span>
            <span className={styles.titleText}>{name}</span>
          </div>
          <div className={styles.topActions}>
            <a href={url} target="_blank" rel="noreferrer" className={styles.linkBtn}>Open original ↗</a>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolGroup}>
            <button
              className={`${styles.toolBtn} ${tool === 'pen' ? styles.toolBtnActive : ''}`}
              onClick={() => setTool('pen')} title="Pen"
            >✏️</button>
            <button
              className={`${styles.toolBtn} ${tool === 'highlighter' ? styles.toolBtnActive : ''}`}
              onClick={() => setTool('highlighter')} title="Highlighter"
            >🖍️</button>
            <button
              className={`${styles.toolBtn} ${tool === 'eraser' ? styles.toolBtnActive : ''}`}
              onClick={() => setTool('eraser')} title="Eraser"
            >🧽</button>
          </div>

          {tool === 'pen' && (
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
        </div>

        <div className={styles.canvasWrap}>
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
            <button className="eq-btn ghost" disabled={pageNum <= 1} onClick={() => setPageNum(p => p - 1)}>← Prev</button>
            <span className={styles.pageLabel}>Page {pageNum} of {numPages}</span>
            <button className="eq-btn ghost" disabled={pageNum >= numPages} onClick={() => setPageNum(p => p + 1)}>Next →</button>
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
