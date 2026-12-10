import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from './Modal'
import { Field, Input, Textarea, Button, Alert } from './FormControls'
import AgentLoader from './AgentLoader'
import { createCandidate } from '../api/candidates'
import { extractErrorMessage } from '../api/client'

const LOADING_MESSAGES = [
  'Agent 2 is reading the resume…',
  'Comparing skills against the job…',
  'Scoring the match…',
]

export default function ScreenCandidateModal({ open, onClose, jobId, onScreened }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState('paste')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [resumeText, setResumeText] = useState('')
  const [file, setFile] = useState(null)
  const [source, setSource] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const reset = () => {
    setName('')
    setEmail('')
    setResumeText('')
    setFile(null)
    setSource('')
    setError('')
    setMode('paste')
  }

  const handleClose = () => {
    if (loading) return
    reset()
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!name.trim() || !email.trim()) {
      setError('Candidate name and email are required.')
      return
    }
    if (mode === 'paste' && !resumeText.trim()) {
      setError('Paste the resume text first.')
      return
    }
    if (mode === 'upload' && !file) {
      setError('Choose a resume file first.')
      return
    }
    setLoading(true)
    try {
      const data = await createCandidate({
        jobId,
        candidateName: name,
        candidateEmail: email,
        resumeText: mode === 'paste' ? resumeText : undefined,
        file: mode === 'upload' ? file : undefined,
        source,
      })
      reset()
      onClose()
      onScreened?.(data.candidate)
      navigate(`/jobs/${jobId}/candidates/${data.candidate._id}`)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not screen this candidate. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Screen a candidate" maxWidth="max-w-xl">
      {loading ? (
        <AgentLoader messages={LOADING_MESSAGES} />
      ) : (
        <form onSubmit={handleSubmit}>
          {error && <Alert>{error}</Alert>}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Candidate name">
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Sharma" />
            </Field>
            <Field label="Candidate email">
              <Input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@email.com"
              />
            </Field>
          </div>

          <Field label="Source" hint="Optional — where did this candidate come from?">
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full rounded-lg border border-navy-100 px-3 py-2 text-sm text-navy-700"
            >
              <option value="">Unknown</option>
              <option value="Employee Referral">Employee Referral</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="Job Board">Job Board</option>
              <option value="Company Website">Company Website</option>
              <option value="Other">Other</option>
            </select>
          </Field>

          <div className="mb-4 inline-flex rounded-lg bg-navy-50 p-1">
            {['paste', 'upload'].map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  mode === m ? 'bg-white text-navy-700 shadow-sm' : 'text-navy-400 hover:text-navy-700'
                }`}
              >
                {m === 'paste' ? 'Paste text' : 'Upload file'}
              </button>
            ))}
          </div>

          {mode === 'paste' ? (
            <Field label="Resume text">
              <Textarea
                rows={8}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste the candidate's resume here…"
              />
            </Field>
          ) : (
            <Field label="Resume file" hint="PDF, DOCX, or TXT.">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-navy-100 bg-navy-50/40 px-4 py-8 text-center transition-colors hover:border-brand-300">
                <UploadIcon />
                <span className="text-sm font-semibold text-navy-700">
                  {file ? file.name : 'Click to choose a file'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </Field>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit">Screen candidate</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function UploadIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 15V4M12 4L8 8M12 4l4 4M5 16v2a2 2 0 002 2h10a2 2 0 002-2v-2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
