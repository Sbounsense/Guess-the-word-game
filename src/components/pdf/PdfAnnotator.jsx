import { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import Icon from '../icons/Icon.jsx'
import styles from './PdfAnnotator.module.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const MIN_ZOOM = 0.6
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25

export default function PdfAnnotator({ url, name, onClose }) {
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [zoom, setZoom] = useState(1)

  const pdfRef = useRef(null)
  const pageCanvasRef = useRef(null)
  const renderTokenRef = useRef(0)
  const canvasWrapRef = useRef(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom

  useEffect(() => {
    let cancelled = false
    setStatus('loading')

    pdfjsLib.getDocument({ url }).promise.then(pdf => {
      if (cancelled) return
      pdfRef.current = pdf
      setNumPages(pdf.numPages)
      setStatus('ready')
    }).catch(() => {
      if (!cancelled) setStatus('error')
    })

    return () => { cancelled = true }
  }, [url])

  const renderPage = useCallback(async () => {
    const pdf = pdfRef.current
    if (!pdf) return
    // renderPage is async and can overlap itself — React StrictMode's dev-mode
    // double-invoke, or a user clicking zoom rapidly, can fire a second call
    // before the first finishes. Without this token, both calls race to
    // resize the same canvas and can leave it at the wrong scale.
    const myToken = ++renderTokenRef.current
    const page = await pdf.getPage(pageNum)
    if (myToken !== renderTokenRef.current) return
    // Measure from canvasWrap (sized by the modal layout), not canvasStack —
    // canvasStack's width is derived from the canvas we're about to resize,
    // so on the very first render (canvas still at its 300px browser
    // default) that self-reference would lock the fit scale onto 300px.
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
  }, [pageNum, zoom])

  useEffect(() => {
    if (status === 'ready') renderPage()
  }, [status, pageNum, zoom, renderPage])

  useEffect(() => {
    const onResize = () => { if (status === 'ready') renderPage() }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [status, renderPage])

  // Two-finger pinch-to-zoom + pan. The touchmove listener is only attached
  // while a second finger is actually down, and detached the instant it
  // lifts, so a normal single-finger touch (scroll) is never affected by it.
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

  const zoomIn = () => setZoom(z => Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2)))
  const zoomOut = () => setZoom(z => Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2)))
  const zoomReset = () => setZoom(1)

  return (
    <div className={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.sheet}>
        <div className={styles.topBar}>
          <div className={styles.titleBlock}>
            <Icon name="scroll" size={20} className={styles.pdfIcon} />
            <span className={styles.titleText}>{name}</span>
          </div>
          <div className={styles.topActions}>
            <a href={url} target="_blank" rel="noreferrer" className={styles.linkBtn}>Open original ↗</a>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolGroup}>
            <button className={styles.toolBtn} onClick={zoomOut} disabled={zoom <= MIN_ZOOM} title="Zoom out">−</button>
            <button className={styles.zoomLabel} onClick={zoomReset} title="Reset zoom">{Math.round(zoom * 100)}%</button>
            <button className={styles.toolBtn} onClick={zoomIn} disabled={zoom >= MAX_ZOOM} title="Zoom in">+</button>
          </div>
          {numPages > 1 && <span className={styles.pageLabel}>Page {pageNum} of {numPages}</span>}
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
          </div>

          {status === 'ready' && numPages > 1 && (
            <>
              <button
                className={`${styles.navArrow} ${styles.navArrowLeft}`}
                disabled={pageNum <= 1}
                onClick={() => setPageNum(p => p - 1)}
                aria-label="Previous page"
              >←</button>
              <button
                className={`${styles.navArrow} ${styles.navArrowRight}`}
                disabled={pageNum >= numPages}
                onClick={() => setPageNum(p => p + 1)}
                aria-label="Next page"
              >→</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
