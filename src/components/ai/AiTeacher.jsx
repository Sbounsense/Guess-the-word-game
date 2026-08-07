import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import Icon from '../icons/Icon.jsx'
import styles from './AiTeacher.module.css'

const SpeechRecognitionApi =
  typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null

const LANGUAGES = {
  en: { label: 'English', recognitionLocale: 'en-US' },
  ru: { label: 'Русский', recognitionLocale: 'ru-RU' },
  uz: { label: "O'zbekcha", recognitionLocale: 'uz-UZ' },
}

// English lectures come from Groq TTS (wav); Russian/Uzbek come from
// Azure TTS (mp3) — the backend tells us which via audioFormat.
function base64ToBlobUrl(base64, format) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: format === 'wav' ? 'audio/wav' : 'audio/mpeg' }))
}

// A silent, near-zero-length WAV. Safari revokes an element's "user
// gesture" permission to play by the time the lecture fetch resolves,
// so we play this synchronously inside the click handler to unlock the
// element up front — after that, later programmatic play() calls on
// the same element (post-fetch, post-await) are allowed for the rest
// of the session.
const SILENT_AUDIO_SRC = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAAAAAA=='

function unlockAudioPlayback(audio) {
  if (!audio) return
  audio.src = SILENT_AUDIO_SRC
  audio.play().catch(() => {})
}

export default function AiTeacher({ lessonTitle, lessonContent }) {
  // idle | loading-lecture | lecturing | listening | loading-answer | answering | error
  const [state, setState] = useState('idle')
  const [language, setLanguage] = useState('en')
  const [captionText, setCaptionText] = useState('')
  const [transcript, setTranscript] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const audioRef = useRef(null)
  const lectureUrlRef = useRef(null)
  const lecturePausedAtRef = useRef(0)
  const recognitionRef = useRef(null)
  const transcriptRef = useRef('')

  // Supabase's client throws a generic "Edge Function returned a non-2xx
  // status code" for every HTTP-level failure — the real reason is JSON in
  // the response body (error.context), which it never reads for you.
  const realErrorMessage = async (error) => {
    try {
      const body = await error.context.json()
      if (body?.error) return body.error
    } catch {
      // context wasn't readable JSON (network error, non-Response context, etc.)
    }
    return error.message || 'AI Teacher request failed'
  }

  const invokeOnce = async (mode, question) => {
    const { data, error } = await supabase.functions.invoke('ai-teacher', {
      body: { mode, lessonTitle, lessonContent, question, language },
    })
    if (error) throw new Error(await realErrorMessage(error))
    if (data?.error) throw new Error(data.error)
    return data
  }

  // A couple of 500s were observed in prod immediately followed by a
  // successful retry — looked like a transient upstream Groq hiccup
  // rather than misconfiguration, so retry once before surfacing it.
  const invoke = async (mode, question) => {
    try {
      return await invokeOnce(mode, question)
    } catch (e) {
      await new Promise(r => setTimeout(r, 800))
      return await invokeOnce(mode, question)
    }
  }

  const fail = (e) => {
    setErrorMsg(e instanceof Error ? e.message : String(e))
    setState('error')
  }

  const startLecture = async () => {
    setState('loading-lecture')
    setErrorMsg('')
    try {
      const data = await invoke('lecture')
      setCaptionText(data.text)
      const url = base64ToBlobUrl(data.audioBase64, data.audioFormat)
      lectureUrlRef.current = url
      const audio = audioRef.current
      audio.src = url
      audio.currentTime = 0
      audio.onended = () => setState('idle')
      setState('lecturing')
      await audio.play()
    } catch (e) {
      fail(e)
    }
  }

  const raiseHand = () => {
    if (state !== 'lecturing') return
    const audio = audioRef.current
    lecturePausedAtRef.current = audio.currentTime
    audio.pause()

    if (!SpeechRecognitionApi) {
      fail(new Error('Voice input is not supported in this browser — try Chrome.'))
      return
    }

    transcriptRef.current = ''
    setTranscript('')
    setState('listening')

    const recognition = new SpeechRecognitionApi()
    recognition.lang = LANGUAGES[language].recognitionLocale
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    let recognitionError = null
    let ended = false
    let watchdog = null
    let abortGrace = null

    recognition.onresult = (event) => {
      let text = ''
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript
      transcriptRef.current = text
      setTranscript(text)
    }
    recognition.onerror = (event) => {
      recognitionError = event.error === 'no-speech'
        ? "Didn't catch that — click Raise Hand to try again."
        : event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Microphone access is blocked — allow it in your browser settings, then try again.'
        : event.error === 'language-not-supported'
        ? `Voice input isn't available in ${LANGUAGES[language].label} in this browser — try English or Russian, or try again.`
        : 'Could not hear you — click Raise Hand to try again.'
    }
    // onend always fires after onerror, so only fall through to asking the
    // question when recognition actually ended cleanly.
    recognition.onend = () => {
      ended = true
      clearTimeout(watchdog)
      clearTimeout(abortGrace)
      if (recognitionError) {
        fail(new Error(recognitionError))
        return
      }
      askQuestion()
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      fail(new Error('Could not start voice input — try again.'))
      return
    }

    // Some browsers silently never fire any event for an unsupported
    // recognition language instead of erroring, which would otherwise
    // leave the UI stuck in "listening" forever.
    watchdog = setTimeout(() => {
      if (ended) return
      recognition.abort()
      abortGrace = setTimeout(() => {
        if (!ended) fail(new Error(`Voice input isn't responding in ${LANGUAGES[language].label} — try English or Russian, or try again.`))
      }, 500)
    }, 12000)
  }

  const askQuestion = async () => {
    const q = transcriptRef.current.trim()
    if (!q) {
      setState('lecturing')
      audioRef.current?.play()
      return
    }
    setState('loading-answer')
    try {
      const data = await invoke('question', q)
      setCaptionText(data.text)
      const url = base64ToBlobUrl(data.audioBase64, data.audioFormat)
      const audio = audioRef.current
      audio.src = url
      audio.onended = () => {
        URL.revokeObjectURL(url)
        resumeLecture()
      }
      setState('answering')
      await audio.play()
    } catch (e) {
      fail(e)
    }
  }

  const resumeLecture = () => {
    const audio = audioRef.current
    if (!lectureUrlRef.current) {
      setState('idle')
      return
    }
    audio.src = lectureUrlRef.current
    audio.currentTime = lecturePausedAtRef.current
    audio.onended = () => setState('idle')
    setState('lecturing')
    audio.play()
  }

  const stop = () => {
    audioRef.current?.pause()
    recognitionRef.current?.stop()
    if (lectureUrlRef.current) {
      URL.revokeObjectURL(lectureUrlRef.current)
      lectureUrlRef.current = null
    }
    setCaptionText('')
    setState('idle')
  }

  const circleIcon = state === 'listening' ? '🎤' : state === 'error' ? '⚠️' : '🎓'
  const subtitle =
    state === 'idle' ? 'Tap to hear this lesson explained as a live lecture' :
    state === 'loading-lecture' ? 'Preparing your lecture…' :
    state === 'lecturing' ? 'Lecturing — raise your hand to ask something' :
    state === 'listening' ? 'Listening — ask your question…' :
    state === 'loading-answer' ? 'Thinking…' :
    state === 'answering' ? 'Answering your question…' :
    'Something went wrong'
  const isActive = state !== 'idle' && state !== 'error'
  const isBusy = state === 'loading-lecture' || state === 'loading-answer'

  const onCircleClick = () => {
    if (state === 'idle') {
      unlockAudioPlayback(audioRef.current)
      startLecture()
    } else if (state === 'lecturing' || state === 'answering') {
      stop()
    }
  }

  return (
    <div className={`eq-card ${styles.wrap}`}>
      <audio ref={audioRef} className={styles.hiddenAudio} />

      <div className={styles.row}>
        <button
          type="button"
          className={[
            styles.circle,
            isActive ? styles.circleActive : '',
            state === 'listening' ? styles.circleListening : '',
            isBusy ? styles.circleBusy : '',
          ].join(' ')}
          onClick={onCircleClick}
          disabled={isBusy || state === 'listening'}
          aria-label="AI Teacher"
        >
          {isActive && <span className={styles.pulseRing} />}
          <span className={styles.circleIcon}>{circleIcon}</span>
        </button>
        <div className={styles.info}>
          <div className={styles.title}>AI Teacher</div>
          <div className={styles.subtitle}>{subtitle}</div>
        </div>
        {state === 'idle' && (
          <select
            className={styles.languageSelect}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Lecture language"
          >
            {Object.entries(LANGUAGES).map(([code, info]) => (
              <option key={code} value={code}>{info.label}</option>
            ))}
          </select>
        )}
      </div>

      {(state === 'lecturing' || state === 'answering' || state === 'loading-answer') && (
        <div className={styles.panel}>
          {captionText && <p className={styles.caption}>{captionText}</p>}
          <div className={styles.controls}>
            {state === 'lecturing' && (
              <button className="eq-btn ghost" onClick={raiseHand}><Icon name="hand" size={16} style={{ display: 'inline-block', verticalAlign: '-3px', marginRight: 6 }} /> Raise Hand</button>
            )}
            <button className="eq-btn ghost" onClick={stop}>⏹ Stop</button>
          </div>
        </div>
      )}

      {state === 'listening' && (
        <div className={`${styles.panel} ${styles.listening}`}>
          {transcript && <p className={styles.transcript}>"{transcript}"</p>}
          <button
            className="eq-btn ghost"
            onClick={() => recognitionRef.current?.stop()}
          >
            Done Asking
          </button>
        </div>
      )}

      {state === 'error' && (
        <div className={`${styles.panel} ${styles.errorBox}`}>
          <p>{errorMsg}</p>
          <button className="eq-btn ghost" onClick={stop}>Reset</button>
        </div>
      )}
    </div>
  )
}
