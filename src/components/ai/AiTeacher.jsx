import { useRef, useState } from 'react'
import { supabase } from '../../services/supabase.js'
import Card from '../ui/Card.jsx'
import Button from '../ui/Button.jsx'
import styles from './AiTeacher.module.css'

const SpeechRecognitionApi =
  typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null

function base64ToBlobUrl(base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
}

export default function AiTeacher({ lessonTitle, lessonContent }) {
  // idle | loading-lecture | lecturing | listening | loading-answer | answering | error
  const [state, setState] = useState('idle')
  const [captionText, setCaptionText] = useState('')
  const [transcript, setTranscript] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const audioRef = useRef(null)
  const lectureUrlRef = useRef(null)
  const lecturePausedAtRef = useRef(0)
  const recognitionRef = useRef(null)
  const transcriptRef = useRef('')

  const invoke = async (mode, question) => {
    const { data, error } = await supabase.functions.invoke('ai-teacher', {
      body: { mode, lessonTitle, lessonContent, question },
    })
    if (error) throw new Error(error.message || 'AI Teacher request failed')
    if (data?.error) throw new Error(data.error)
    return data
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
      const url = base64ToBlobUrl(data.audioBase64)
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
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
      let text = ''
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript
      transcriptRef.current = text
      setTranscript(text)
    }
    recognition.onerror = () => {
      fail(new Error('Could not hear you — click Raise Hand to try again.'))
    }
    recognition.onend = () => {
      askQuestion()
    }

    recognitionRef.current = recognition
    recognition.start()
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
      const url = base64ToBlobUrl(data.audioBase64)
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

  return (
    <Card className={styles.wrap}>
      <audio ref={audioRef} className={styles.hiddenAudio} />

      <div className={styles.header}>
        <span className={styles.icon}>🎓</span>
        <div>
          <div className={styles.title}>AI Teacher</div>
          <div className={styles.subtitle}>Get this lesson explained as a live spoken lecture</div>
        </div>
      </div>

      {state === 'idle' && (
        <Button onClick={startLecture}>▶ Start Lecture</Button>
      )}

      {state === 'loading-lecture' && (
        <div className={styles.status}>Preparing your lecture…</div>
      )}

      {(state === 'lecturing' || state === 'answering' || state === 'loading-answer') && (
        <>
          {captionText && <p className={styles.caption}>{captionText}</p>}
          <div className={styles.controls}>
            {state === 'lecturing' && (
              <Button variant="secondary" onClick={raiseHand}>✋ Raise Hand</Button>
            )}
            {state === 'loading-answer' && <div className={styles.status}>Thinking…</div>}
            {state === 'answering' && <div className={styles.status}>🔊 Answering your question…</div>}
            <Button variant="secondary" onClick={stop}>⏹ Stop</Button>
          </div>
        </>
      )}

      {state === 'listening' && (
        <div className={styles.listening}>
          <div className={styles.status}>🎤 Listening — ask your question…</div>
          {transcript && <p className={styles.transcript}>"{transcript}"</p>}
          <Button
            variant="secondary"
            onClick={() => recognitionRef.current?.stop()}
          >
            Done Asking
          </Button>
        </div>
      )}

      {state === 'error' && (
        <div className={styles.errorBox}>
          <p>{errorMsg}</p>
          <Button variant="secondary" onClick={stop}>Reset</Button>
        </div>
      )}
    </Card>
  )
}
