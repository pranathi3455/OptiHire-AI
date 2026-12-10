import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getCandidate, evaluateAnswers } from '../api/candidates'
import { extractErrorMessage } from '../api/client'
import { Button, Alert, Textarea } from '../components/FormControls'
import AgentLoader from '../components/AgentLoader'
import MicPermissionModal from '../components/MicPermissionModal'
import CameraPermissionModal from '../components/CameraPermissionModal'

const SpeechRecognitionClass =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const synthAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window
const cameraApiAvailable = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

const MIC_PERMANENT_KEY = 'optihire_mic_permission' // 'always' | 'never', in localStorage
const MIC_SESSION_KEY = 'optihire_mic_permission_session' // 'while_using', in sessionStorage
const CAM_PERMANENT_KEY = 'optihire_cam_permission'
const CAM_SESSION_KEY = 'optihire_cam_permission_session'

function readStoredChoice(permanentKey, sessionKey) {
  const permanent = localStorage.getItem(permanentKey)
  if (permanent === 'always' || permanent === 'never') return permanent
  const session = sessionStorage.getItem(sessionKey)
  if (session === 'while_using') return 'while_using'
  return null
}

const MIC_CHOICE_LABELS = {
  while_using: 'Allowed for this visit',
  always: 'Always allowed on this device',
  never: 'Turned off — typing only',
}
const CAM_CHOICE_LABELS = {
  while_using: 'Allowed for this visit',
  always: 'Always allowed on this device',
  never: 'Turned off',
}

const CATEGORY_LABELS = {
  technical: 'Technical',
  behavioral: 'Behavioral',
  gap_focused: 'Gap-focused',
}

function flattenQuestions(iq) {
  if (!iq) return []
  const list = []
  ;(iq.technical_questions || []).forEach((q) => list.push({ question: q, category: 'technical' }))
  ;(iq.behavioral_questions || []).forEach((q) => list.push({ question: q, category: 'behavioral' }))
  ;(iq.gap_focused_questions || []).forEach((q) => list.push({ question: q, category: 'gap_focused' }))
  return list
}

export default function InterviewSession() {
  const { jobId, candidateId } = useParams()
  const navigate = useNavigate()

  const [candidate, setCandidate] = useState(null)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({}) // { [index]: text }
  const [isRecording, setIsRecording] = useState(false)
  const [micError, setMicError] = useState('')
  const [micChoice, setMicChoice] = useState(() => readStoredChoice(MIC_PERMANENT_KEY, MIC_SESSION_KEY))
  const [showMicModal, setShowMicModal] = useState(false)
  const [camChoice, setCamChoice] = useState(() => readStoredChoice(CAM_PERMANENT_KEY, CAM_SESSION_KEY))
  const [showCamModal, setShowCamModal] = useState(false)
  const [camError, setCamError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const recognitionRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  useEffect(() => {
    getCandidate(candidateId)
      .then(setCandidate)
      .catch((err) => setError(extractErrorMessage(err, 'Could not load this candidate.')))
  }, [candidateId])

  useEffect(() => {
    if (!candidate?.interview_questions) return
    if (SpeechRecognitionClass && micChoice === null) {
      setShowMicModal(true)
    } else if (cameraApiAvailable && camChoice === null) {
      setShowCamModal(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidate])

  const handleMicChoice = (choice) => {
    if (choice === 'always' || choice === 'never') {
      localStorage.setItem(MIC_PERMANENT_KEY, choice)
      sessionStorage.removeItem(MIC_SESSION_KEY)
    } else {
      sessionStorage.setItem(MIC_SESSION_KEY, 'while_using')
      localStorage.removeItem(MIC_PERMANENT_KEY)
    }
    setMicChoice(choice)
    setShowMicModal(false)
    if (cameraApiAvailable && camChoice === null) setShowCamModal(true)
  }

  const resetMicChoice = () => {
    localStorage.removeItem(MIC_PERMANENT_KEY)
    sessionStorage.removeItem(MIC_SESSION_KEY)
    setMicChoice(null)
    setShowMicModal(true)
  }

  const handleCamChoice = (choice) => {
    if (choice === 'always' || choice === 'never') {
      localStorage.setItem(CAM_PERMANENT_KEY, choice)
      sessionStorage.removeItem(CAM_SESSION_KEY)
    } else {
      sessionStorage.setItem(CAM_SESSION_KEY, 'while_using')
      localStorage.removeItem(CAM_PERMANENT_KEY)
    }
    setCamChoice(choice)
    setShowCamModal(false)
  }

  const resetCamChoice = () => {
    stopCamera()
    localStorage.removeItem(CAM_PERMANENT_KEY)
    sessionStorage.removeItem(CAM_SESSION_KEY)
    setCamChoice(null)
    setShowCamModal(true)
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const micAllowed = micChoice === 'always' || micChoice === 'while_using'
  const camAllowed = camChoice === 'always' || camChoice === 'while_using'

  useEffect(() => {
    if (!camAllowed) {
      stopCamera()
      return
    }
    let cancelled = false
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
      .catch((err) => {
        setCamError(
          err.name === 'NotAllowedError'
            ? 'Camera access was blocked in your browser.'
            : 'Could not start the camera — continuing without video.'
        )
      })
    return () => {
      cancelled = true
    }
  }, [camAllowed])

  useEffect(() => stopCamera, [])

  const questions = useMemo(() => flattenQuestions(candidate?.interview_questions), [candidate])
  const current = questions[index]
  const isLast = index === questions.length - 1
  const answeredCount = Object.values(answers).filter((a) => a && a.trim()).length

  const speakQuestion = (text) => {
    if (!synthAvailable) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.98
    window.speechSynthesis.speak(utterance)
  }

  useEffect(() => {
    if (current) speakQuestion(current.question)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, candidate])

  const startRecording = () => {
    if (!SpeechRecognitionClass) {
      setMicError("Your browser doesn't support voice capture. Type your answer below instead.")
      return
    }
    setMicError('')
    const recognition = new SpeechRecognitionClass()
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.continuous = true

    let finalTranscript = answers[index] || ''

    recognition.onresult = (event) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          finalTranscript += (finalTranscript ? ' ' : '') + transcript.trim()
        } else {
          interim += transcript
        }
      }
      setAnswers((a) => ({ ...a, [index]: (finalTranscript + ' ' + interim).trim() }))
    }
    recognition.onerror = (event) => {
      setMicError(
        event.error === 'not-allowed'
          ? 'Microphone access was blocked. Allow it in your browser, or type your answer below.'
          : `Voice capture stopped (${event.error}). You can keep typing your answer.`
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

  const handleFinish = async () => {
    stopRecording()
    stopCamera()
    setSubmitError('')
    const qaPairs = questions.map((q, i) => ({
      question: q.question,
      category: q.category,
      answer: (answers[i] || '').trim() || "(No answer provided.)",
      answer_type: 'speech',
    }))
    setSubmitting(true)
    try {
      await evaluateAnswers(candidateId, qaPairs)
      navigate(`/jobs/${jobId}/candidates/${candidateId}`)
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Could not evaluate these answers. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (error) return <Alert>{error}</Alert>

  if (!candidate) {
    return <AgentLoader messages={['Loading interview…']} />
  }

  if (!candidate.interview_questions) {
    return (
      <Alert>
        This candidate doesn't have interview questions yet. Generate them from the candidate page first.
      </Alert>
    )
  }

  if (submitting) {
    return (
      <AgentLoader
        messages={['Agent 5 is reviewing the transcript…', 'Scoring each answer…', 'Weighing it against the role…']}
      />
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm font-semibold text-navy-400">
          Question {index + 1} of {questions.length} · {answeredCount} answered
        </p>
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-brand-700">
          {CATEGORY_LABELS[current.category]}
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-navy-50 mb-4 overflow-hidden">
        <div
          className="h-full rounded-full bg-brand-gradient transition-all"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      {SpeechRecognitionClass && micChoice && (
        <div className="mb-2 flex items-center gap-2 text-xs text-navy-400">
          <MicIcon />
          Microphone: <span className="font-semibold text-navy-700">{MIC_CHOICE_LABELS[micChoice]}</span>
          <button type="button" onClick={resetMicChoice} className="font-semibold text-brand-600 hover:underline">
            Change
          </button>
        </div>
      )}
      {cameraApiAvailable && camChoice && (
        <div className="mb-5 flex items-center gap-2 text-xs text-navy-400">
          <CameraIcon />
          Camera: <span className="font-semibold text-navy-700">{CAM_CHOICE_LABELS[camChoice]}</span>
          <button type="button" onClick={resetCamChoice} className="font-semibold text-brand-600 hover:underline">
            Change
          </button>
        </div>
      )}

      {camError && <div className="mb-4"><Alert tone="warn">{camError}</Alert></div>}

      {submitError && <Alert>{submitError}</Alert>}

      <div className="relative rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        {camAllowed && (
          <div className="absolute -top-4 right-6 w-32 sm:w-40 overflow-hidden rounded-xl border-2 border-white bg-navy-900 shadow-pop">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="aspect-[4/3] w-full object-cover [transform:scaleX(-1)]"
            />
            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse-soft" />
              LIVE
            </span>
          </div>
        )}
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-lg font-bold text-navy-700 leading-snug">{current.question}</p>
          {synthAvailable && (
            <button
              onClick={() => speakQuestion(current.question)}
              className="shrink-0 rounded-full p-2 text-brand-500 hover:bg-brand-50"
              aria-label="Replay question"
              type="button"
            >
              <SpeakerIcon />
            </button>
          )}
        </div>

        <div className="mt-5">
          {micError && <Alert tone="warn">{micError}</Alert>}
          <div className="flex items-center gap-3 mb-3">
            {SpeechRecognitionClass && micAllowed && (
              <Button
                type="button"
                variant={isRecording ? 'danger' : 'secondary'}
                onClick={isRecording ? stopRecording : startRecording}
              >
                <MicIcon />
                {isRecording ? 'Stop recording' : 'Record answer'}
              </Button>
            )}
            {isRecording && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
                <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse-soft" />
                Listening…
              </span>
            )}
          </div>
          <Textarea
            rows={5}
            value={answers[index] || ''}
            onChange={(e) => setAnswers((a) => ({ ...a, [index]: e.target.value }))}
            placeholder={
              SpeechRecognitionClass && micAllowed
                ? 'Your transcribed answer appears here — feel free to edit it, or just type instead.'
                : "Type the candidate's answer here."
            }
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={goBack} disabled={index === 0}>
          ← Back
        </Button>
        {isLast ? (
          <Button type="button" onClick={handleFinish}>
            Finish interview
          </Button>
        ) : (
          <Button type="button" onClick={goNext}>
            Next question →
          </Button>
        )}
      </div>

      <MicPermissionModal open={showMicModal} onChoose={handleMicChoice} />
      <CameraPermissionModal open={showCamModal} onChoose={handleCamChoice} />
    </div>
  )
}

function SpeakerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M2 6.5h2.5L9 3v12L4.5 11.5H2v-5z" fill="currentColor" />
      <path d="M12 6c1 .8 1.6 1.8 1.6 3s-.6 2.2-1.6 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function MicIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <rect x="5.5" y="1.5" width="4" height="7" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3 7.5a4.5 4.5 0 009 0M7.5 12v1.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function CameraIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <rect x="1.5" y="4" width="8.5" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 6.2l2.7-1.7v5l-2.7-1.7" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}
