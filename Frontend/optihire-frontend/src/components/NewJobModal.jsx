import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from './Modal'
import { Field, Input, Textarea, Button, Alert } from './FormControls'
import AgentLoader from './AgentLoader'
import { createJob } from '../api/jobs'
import { extractErrorMessage } from '../api/client'

const LOADING_MESSAGES = [
  'Agent 1 is reading the job description…',
  'Extracting required skills…',
  'Structuring responsibilities…',
]

export default function NewJobModal({ open, onClose, onCreated }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState('paste') // 'paste' | 'upload'
  const [jdText, setJdText] = useState('')
  const [file, setFile] = useState(null)
  const [salaryMin, setSalaryMin] = useState('')
  const [salaryMax, setSalaryMax] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const reset = () => {
    setJdText('')
    setFile(null)
    setSalaryMin('')
    setSalaryMax('')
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
    if (mode === 'paste' && !jdText.trim()) {
      setError('Paste a job description first.')
      return
    }
    if (mode === 'upload' && !file) {
      setError('Choose a PDF, DOCX, or TXT file first.')
      return
    }
    setLoading(true)
    try {
      const data = await createJob({
        jdText: mode === 'paste' ? jdText : undefined,
        file: mode === 'upload' ? file : undefined,
        salaryMin,
        salaryMax,
      })
      reset()
      onClose()
      onCreated?.(data.job)
      navigate(`/jobs/${data.job_id}`)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not parse this job description. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="New job" maxWidth="max-w-xl">
      {loading ? (
        <AgentLoader messages={LOADING_MESSAGES} />
      ) : (
        <form onSubmit={handleSubmit}>
          {error && <Alert>{error}</Alert>}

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
            <Field label="Job description">
              <Textarea
                rows={9}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description here…"
              />
            </Field>
          ) : (
            <Field label="Job description file" hint="PDF, DOCX, or TXT.">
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

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="Salary range min" hint="Optional — annual, your currency">
              <Input type="number" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} placeholder="e.g. 800000" />
            </Field>
            <Field label="Salary range max" hint="Optional">
              <Input type="number" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} placeholder="e.g. 1200000" />
            </Field>
          </div>

          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit">Create job</Button>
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
