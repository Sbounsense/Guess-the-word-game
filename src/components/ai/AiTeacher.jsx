import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import Icon from '../icons/Icon.jsx'
import styles from './AiTeacher.module.css'

const SpeechRecognitionApi =
  typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null
const speechSynthesisApi = typeof window !== 'undefined' ? window.speechSynthesis : null

function pickRussianVoice() {
  if (!speechSynthesisApi) return null
  return speechSynthesisApi.getVoices().find((v) => v.lang?.toLowerCase().startsWith('ru')) || null
}

export default function AiTeacher({ lessonTitle, lessonContent }) {
  // idle | loading-lecture | lecturing | listening | loading-answer | answering | error
  const [state, setState] = useState('idle')
  const [captionText, setCaptionText] = useState('')
  const [transcript, setTranscript] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Groq's TTS models don't cover Russian, so speech comes from the
  // browser's own SpeechSynthesis instead of an audio file from the
  // server. That means "pause/resume" has to be tracked as a text
  // position rather than audio currentTime: lectureTextRef always holds
  // whatever lecture text hasn't been spoken yet, and lectureCharIndexRef
  // tracks progress into it via the utterance's 'boundary' event.
  const lectureTextRef = useRef('')
  const lectureCharIndexRef = useRef(0)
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
      body: { mode, lessonTitle, lessonContent, question },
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

  const speak = (text, onEnd) => {
    if (!speechSynthesisApi) {
      fail(new Error('Voice playback is not supported in this browser — try Chrome.'))
      return
    }
    lectureCharIndexRef.current = 0
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ru-RU'
    const voice = pickRussianVoice()
    if (voice) utterance.voice = voice
    utterance.onboundary = (event) => {
      lectureCharIndexRef.current = event.charIndex
    }
    utterance.onend = () => onEnd?.()
    utterance.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') return
      fail(new Error('Speech playback failed — try again.'))
    }
    speechSynthesisApi.cancel()
    speechSynthesisApi.speak(utterance)
  }

  const startLecture = async () => {
    setState('loading-lecture')
    setErrorMsg('')
    try {
      const data = await invoke('lecture')
      setCaptionText(data.text)
      lectureTextRef.current = data.text
      setState('lecturing')
      speak(data.text, () => setState('idle'))
    } catch (e) {
      fail(e)
    }
  }

  const raiseHand = () => {
    if (state !== 'lecturing') return
    lectureTextRef.current = lectureTextRef.current.slice(lectureCharIndexRef.current)
    speechSynthesisApi?.cancel()

    if (!SpeechRecognitionApi) {
      fail(new Error('Voice input is not supported in this browser — try Chrome.'))
      return
    }

    transcriptRef.current = ''
    setTranscript('')
    setState('listening')

    const recognition = new SpeechRecognitionApi()
    recognition.lang = 'ru-RU'
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    let recognitionError = null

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
        : 'Could not hear you — click Raise Hand to try again.'
    }
    // onend always fires after onerror, so only fall through to asking the
    // question when recognition actually ended cleanly.
    recognition.onend = () => {
      if (recognitionError) {
        fail(new Error(recognitionError))
        return
      }
      askQuestion()
    }

    recognitionRef.current = recognition
    recognition.start()
  }

  const askQuestion = async () => {
    const q = transcriptRef.current.trim()
    if (!q) {
      setState('lecturing')
      speak(lectureTextRef.current, () => setState('idle'))
      return
    }
    setState('loading-answer')
    try {
      const data = await invoke('question', q)
      setCaptionText(data.text)
      setState('answering')
      speak(data.text, resumeLecture)
    } catch (e) {
      fail(e)
    }
  }

  const resumeLecture = () => {
    if (!lectureTextRef.current) {
      setState('idle')
      return
    }
    setState('lecturing')
    speak(lectureTextRef.current, () => setState('idle'))
  }

  const stop = () => {
    speechSynthesisApi?.cancel()
    recognitionRef.current?.stop()
    lectureTextRef.current = ''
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
    if (state === 'idle') startLecture()
    else if (state === 'lecturing' || state === 'answering') stop()
  }

  return (
    <div className={`eq-card ${styles.wrap}`}>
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
