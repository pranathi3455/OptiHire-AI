import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import * as faceapi from 'face-api.js'
import Logo from '../components/Logo'
import { Button, Alert, Textarea } from '../components/FormControls'
import AgentLoader from '../components/AgentLoader'
import MicPermissionModal from '../components/MicPermissionModal'
import CameraPermissionModal from '../components/CameraPermissionModal'
import { getPublicInterview, submitPublicInterview } from '../api/publicInterview'
import { extractErrorMessage } from '../api/client'

const SpeechRecognitionClass =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const synthAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window
const cameraApiAvailable = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

const CATEGORY_LABELS = {
  technical: 'Technical',
  behavioral: 'Behavioral',
  gap_focused: 'Gap-focused',
  coding: 'Coding',
}

// Proctoring tuning: a candidate is tolerated up to this many brief tab/window
// switches, as long as they return within the grace window each time. Exceeding
// the count, OR not returning in time even once, ends the interview.
const SWITCH_GRACE_LIMIT = 3
const SWITCH_RETURN_GRACE_MS = 8000
const INACTIVITY_CHECK_MS = 15000
const INACTIVITY_THRESHOLD_MS = 60000
const FACE_CHECK_INTERVAL_MS = 6000

function flattenQuestions(iq) {
  if (!iq) return []
  const list = []
  ;(iq.technical_questions || []).forEach((q) => list.push({ question: q, category: 'technical', answerType: 'speech' }))
  ;(iq.behavioral_questions || []).forEach((q) => list.push({ question: q, category: 'behavioral', answerType: 'speech' }))
  ;(iq.gap_focused_questions || []).forEach((q) => list.push({ question: q, category: 'gap_focused', answerType: 'speech' }))
  ;(iq.coding_questions || []).forEach((q) => list.push({ question: q, category: 'coding', answerType: 'code' }))
  return list
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-surface bg-page-mesh flex flex-col items-center px-4 py-10">
      <div className="mb-8">
        <Logo size="md" />
      </div>
      <div className="w-full max-w-2xl">{children}</div>
    </div>
  )
}

export default function PublicInterview() {
  const { token } = useParams()

  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [phase, setPhase] = useState('loading')
  const [submitError, setSubmitError] = useState('')

  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [isRecording, setIsRecording] = useState(false)
  const [micError, setMicError] = useState('')
  const [micChoice, setMicChoice] = useState(null)
  const [showMicModal, setShowMicModal] = useState(false)
  const [camChoice, setCamChoice] = useState(null)
  const [showCamModal, setShowCamModal] = useState(false)
  const [camError, setCamError] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const recognitionRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const answersRef = useRef(answers)
  const submittedRef = useRef(false)
  const suppressVisibilityRef = useRef(false)

  // Integrity tracking -- real counted events, submitted alongside answers
  const integrityRef = useRef({ tab_switch: 0, window_blur: 0, inactivity: 0, multiple_faces: 0 })
  const switchReturnTimerRef = useRef(null)
  const lastActivityRef = useRef(Date.now())
  const inactivityCountedRef = useRef(false)
  const faceModelsLoadedRef = useRef(false)
  const faceIntervalRef = useRef(null)
  const faceTrackedRef = useRef(false)

  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  useEffect(() => {
    getPublicInterview(token)
      .then((d) => {
        setData(d)
        setSecondsLeft((d.time_limit_minutes || 20) * 60)
        setPhase('intro')
      })
      .catch((err) => {
        setLoadError(extractErrorMessage(err, 'This interview link could not be loaded.'))
        setPhase('error')
      })
  }, [token])

  const questions = useMemo(() => flattenQuestions(data?.interview_questions), [data])
  const current = questions[index]
  const isLast = index === questions.length - 1

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  const doSubmit = useCallback(
    async (terminatedReason) => {
      if (submittedRef.current) return
      submittedRef.current = true
      recognitionRef.current?.stop()
      clearTimeout(switchReturnTimerRef.current)
      clearInterval(faceIntervalRef.current)
      stopCamera()

      const qaPairs = questions.map((q, i) => ({
        question: q.question,
        category: q.category,
        answer: (answersRef.current[i] || '').trim() || '(No answer provided.)',
        answer_type: q.answerType,
      }))

      setSubmitting(true)
      try {
        await submitPublicInterview(token, qaPairs, terminatedReason || null, {
          ...integrityRef.current,
          face_detection_tracked: faceTrackedRef.current,
        })
        setPhase('submitted')
      } catch (err) {
        setSubmitError(extractErrorMessage(err, 'Could not submit your interview. Please contact the hiring team.'))
        setPhase('error')
      } finally {
        setSubmitting(false)
      }
    },
    [questions, token, stopCamera]
  )

  // Tab-switch / window-blur: tolerated up to SWITCH_GRACE_LIMIT times, as long
  // as the candidate returns within SWITCH_RETURN_GRACE_MS each time. Exceeding
  // the count, or not returning in time even once, ends the interview.
  useEffect(() => {
    if (phase !== 'interview') return

    const registerSwitch = (kind) => {
      if (suppressVisibilityRef.current) return
      integrityRef.current[kind] += 1
      const total = integrityRef.current.tab_switch + integrityRef.current.window_blur
      if (total > SWITCH_GRACE_LIMIT) {
        doSubmit('tab_switch')
        return
      }
      clearTimeout(switchReturnTimerRef.current)
      switchReturnTimerRef.current = setTimeout(() => doSubmit('tab_switch'), SWITCH_RETURN_GRACE_MS)
    }

    const clearReturnTimer = () => clearTimeout(switchReturnTimerRef.current)

    const onVisibilityChange = () => {
      if (document.hidden) registerSwitch('tab_switch')
      else clearReturnTimer()
    }
    const onBlur = () => registerSwitch('window_blur')
    const onFocus = () => clearReturnTimer()

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [phase, doSubmit])

  // Inactivity tracking -- weak signal only, never auto-submits on its own
  useEffect(() => {
    if (phase !== 'interview') return

    const markActive = () => {
      lastActivityRef.current = Date.now()
      inactivityCountedRef.current = false
    }
    window.addEventListener('mousemove', markActive)
    window.addEventListener('keydown', markActive)
    window.addEventListener('click', markActive)

    const id = setInterval(() => {
      if (!inactivityCountedRef.current && Date.now() - lastActivityRef.current > INACTIVITY_THRESHOLD_MS) {
        integrityRef.current.inactivity += 1
        inactivityCountedRef.current = true
      }
    }, INACTIVITY_CHECK_MS)

    return () => {
      window.removeEventListener('mousemove', markActive)
      window.removeEventListener('keydown', markActive)
      window.removeEventListener('click', markActive)
      clearInterval(id)
    }
  }, [phase])

  // Countdown timer
  useEffect(() => {
    if (phase !== 'interview') return
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id)
          doSubmit('time_limit')
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [phase, doSubmit])

  const beginQuestions = () => setPhase('interview')

  const handleMicChoice = (choice) => {
    setMicChoice(choice)
    setShowMicModal(false)
    if (cameraApiAvailable && camChoice === null) setShowCamModal(true)
    else beginQuestions()
  }
  const handleCamChoice = (choice) => {
    setCamChoice(choice)
    setShowCamModal(false)
    beginQuestions()
  }
  const handleStartClick = () => {
    if (SpeechRecognitionClass && micChoice === null) setShowMicModal(true)
    else if (cameraApiAvailable && camChoice === null) setShowCamModal(true)
    else beginQuestions()
  }

  const micAllowed = micChoice === 'always' || micChoice === 'while_using'
  const camAllowed = camChoice === 'always' || camChoice === 'while_using'

  useEffect(() => {
    if (!camAllowed || phase !== 'interview') {
      if (!camAllowed) stopCamera()
      return
    }
    let cancelled = false
    suppressVisibilityRef.current = true
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
        setCamError('')
      })
      .catch(() => setCamError('Could not start the camera — continuing without video.'))
      .finally(() => {
        setTimeout(() => {
          suppressVisibilityRef.current = false
        }, 1500)
      })
    return () => {
      cancelled = true
    }
  }, [camAllowed, phase, stopCamera])

  useEffect(() => stopCamera, [stopCamera])

  // Real, lightweight in-browser face-count detection -- only runs with a
  // live camera; video frames never leave the browser, only a count is kept.
  useEffect(() => {
    if (!camAllowed || phase !== 'interview') return

    let cancelled = false

    const start = async () => {
      try {
        if (!faceModelsLoadedRef.current) {
          await faceapi.nets.tinyFaceDetector.loadFromUri('/models')
          faceModelsLoadedRef.current = true
        }
        if (cancelled) return
        faceTrackedRef.current = true

        faceIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return
          try {
            const detections = await faceapi.detectAllFaces(
              videoRef.current,
              new faceapi.TinyFaceDetectorOptions()
            )
            if (detections.length > 1) integrityRef.current.multiple_faces += 1
          } catch {
            // silent -- a single failed detection frame shouldn't disrupt the interview
          }
        }, FACE_CHECK_INTERVAL_MS)
      } catch {
        faceTrackedRef.current = false
      }
    }
    start()

    return () => {
      cancelled = true
      clearInterval(faceIntervalRef.current)
    }
  }, [camAllowed, phase])

  const speakQuestion = (text) => {
    if (!synthAvailable) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.98
    window.speechSynthesis.speak(utterance)
  }
  useEffect(() => {
    if (phase === 'interview' && current) speakQuestion(current.question)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, phase])

  const startRecording = () => {
    if (!SpeechRecognitionClass) return
    setMicError('')
    suppressVisibilityRef.current = true
    const recognition = new SpeechRecognitionClass()
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.continuous = true
    recognition.onstart = () => {
      setTimeout(() => {
        suppressVisibilityRef.current = false
      }, 1000)
    }
    let finalTranscript = answersRef.current[index] || ''

    recognition.onresult = (event) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) finalTranscript += (finalTranscript ? ' ' : '') + transcript.trim()
        else interim += transcript
      }
      setAnswers((a) => ({ ...a, [index]: (finalTranscript + ' ' + interim).trim() }))
    }
    recognition.onerror = (event) => {
      setMicError(
        event.error === 'not-allowed'
          ? 'Microphone access was blocked. You can type your answer below instead.'
          : `Voice capture stopped (${event.error}). Keep typing if needed.`
      )
      setIsRecording(false)
    }
    recognition.onend = () => setIsRecording(false)
    recognitionRef.current = recognition
    recognition.start()
    setIsRecording(true)
  }
  const stopRecording = () => {
    recognitionRef.current?.stop()
    setIsRecording(false)
  }

  const goNext = () => {
    stopRecording()
    setIndex((i) => Math.min(i + 1, questions.length - 1))
  }
  const goBack = () => {
    stopRecording()
    setIndex((i) => Math.max(i - 1, 0))
  }

  if (phase === 'loading') {
    return (
      <Shell>
        <AgentLoader messages={['Loading your interview…']} />
      </Shell>
    )
  }

  if (phase === 'error') {
    return (
      <Shell>
        <div className="rounded-xl2 border border-navy-50 bg-white p-8 text-center shadow-card">
          <h1 className="font-display text-xl font-bold text-navy-700">This link isn't available</h1>
          <p className="mt-2 text-sm text-navy-400">{loadError || submitError}</p>
        </div>
      </Shell>
    )
  }

  if (phase === 'submitted') {
    return (
      <Shell>
        <div className="rounded-xl2 border border-navy-50 bg-white p-8 text-center shadow-card">
          <h1 className="font-display text-xl font-bold text-navy-700">Thanks — you're all set</h1>
          <p className="mt-2 text-sm text-navy-400">
            Your interview has been submitted. The hiring team will be in touch. You can close this window now.
          </p>
        </div>
      </Shell>
    )
  }

  if (submitting) {
    return (
      <Shell>
        <AgentLoader messages={['Submitting your answers…', 'This will just take a moment…']} />
      </Shell>
    )
  }

  if (phase === 'intro') {
    return (
      <Shell>
        <div className="rounded-xl2 border border-navy-50 bg-white p-8 shadow-card">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-500">AI interview</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy-700">
            Hi {data.candidate_name.split(' ')[0]}, ready when you are
          </h1>
          <p className="mt-2 text-sm text-navy-400">
            This is your interview for <span className="font-semibold text-navy-700">{data.job_title}</span>.
          </p>

          <div className="mt-6 space-y-3">
            <InfoRow icon="⏱">Once started, you'll have {data.time_limit_minutes} minutes to finish.</InfoRow>
            <InfoRow icon="🎙">A microphone lets you speak your answers — typing works too.</InfoRow>
            <InfoRow icon="⚠️" tone="warn">
              Please stay on this tab for the interview. Brief switches are okay, but repeatedly leaving or
              staying away too long will end the interview automatically.
            </InfoRow>
            <InfoRow icon="🔒">This link works once. It won't be usable again after you submit.</InfoRow>
          </div>

          <Button className="mt-7 w-full" onClick={handleStartClick}>
            Start interview
          </Button>
        </div>

        <MicPermissionModal open={showMicModal} onChoose={handleMicChoice} />
        <CameraPermissionModal open={showCamModal} onChoose={handleCamChoice} />
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-navy-400">
          Question {index + 1} of {questions.length}
        </p>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-brand-700">
            {CATEGORY_LABELS[current.category]}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
              secondsLeft < 60 ? 'bg-danger-bg text-danger-text' : 'bg-navy-50 text-navy-700'
            }`}
          >
            ⏱ {formatClock(secondsLeft)}
          </span>
        </div>
      </div>

      <div className="h-1.5 w-full rounded-full bg-navy-50 mb-5 overflow-hidden">
        <div
          className="h-full rounded-full bg-brand-gradient transition-all"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      {camError && <div className="mb-4"><Alert tone="warn">{camError}</Alert></div>}

      <div className="relative rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        {camAllowed && (
          <div className="absolute -top-4 right-6 w-28 sm:w-36 overflow-hidden rounded-xl border-2 border-white bg-navy-900 shadow-pop">
            <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full object-cover [transform:scaleX(-1)]" />
            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse-soft" />
              LIVE
            </span>
          </div>
        )}
        <div className={camAllowed ? 'pr-36 sm:pr-44' : ''}>
          <p className="font-display text-lg font-bold text-navy-700 leading-snug">{current.question}</p>
          {synthAvailable && (
            <div className="mt-3 flex items-center gap-1">
              <button
                onClick={() => speakQuestion(current.question)}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-50"
                aria-label="Replay question"
                type="button"
              >
                🔊 Replay
              </button>
              <button
                onClick={() => window.speechSynthesis.cancel()}
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-navy-400 hover:bg-navy-50"
                aria-label="Stop reading"
                type="button"
              >
                🔇 Stop
              </button>
            </div>
          )}
        </div>

        <div className="mt-5">
          {micError && <Alert tone="warn">{micError}</Alert>}
          {current.category !== 'coding' && (
            <div className="flex items-center gap-3 mb-3">
              {SpeechRecognitionClass && micAllowed && (
                <Button type="button" variant={isRecording ? 'danger' : 'secondary'} onClick={isRecording ? stopRecording : startRecording}>
                  🎙 {isRecording ? 'Stop recording' : 'Record answer'}
                </Button>
              )}
              {isRecording && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
                  <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse-soft" />
                  Listening…
                </span>
              )}
            </div>
          )}
          {current.category === 'coding' && (
            <p className="mb-2 text-xs font-semibold text-navy-400">
              Write your solution below — no need to speak it out loud.
            </p>
          )}
          <Textarea
            rows={current.category === 'coding' ? 12 : 5}
            value={answers[index] || ''}
            onChange={(e) => setAnswers((a) => ({ ...a, [index]: e.target.value }))}
            placeholder={current.category === 'coding' ? 'Write your code here…' : 'Type or speak your answer…'}
            className={current.category === 'coding' ? 'font-mono text-sm' : ''}
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={goBack} disabled={index === 0}>
          ← Back
        </Button>
        {isLast ? (
          <Button type="button" onClick={() => doSubmit(null)}>
            Finish interview
          </Button>
        ) : (
          <Button type="button" onClick={goNext}>
            Next question →
          </Button>
        )}
      </div>
    </Shell>
  )
}

function InfoRow({ icon, children, tone }) {
  return (
    <div className={`flex gap-3 rounded-lg px-3.5 py-2.5 text-sm ${tone === 'warn' ? 'bg-warn-bg text-warn-text' : 'bg-navy-50/60 text-navy-700'}`}>
      <span className="shrink-0">{icon}</span>
      <span className="leading-snug">{children}</span>
    </div>
  )
}