import { useState } from 'react'
import Modal from './Modal'
import { Button, Alert } from './FormControls'
import AgentLoader from './AgentLoader'
import { generateInterviewInvite, sendInterviewInvite } from '../api/candidates'
import { extractErrorMessage } from '../api/client'

export default function InterviewInviteModal({ open, onClose, candidateId, onSent }) {
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = async () => {
    setError('')
    setLoading(true)
    try {
      const data = await generateInterviewInvite(candidateId)
      setPreview(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not generate an interview link for this candidate.'))
    } finally {
      setLoading(false)
    }
  }

  const handleOpen = () => {
    if (!preview) load()
  }

  const handleSend = async () => {
    setError('')
    setSending(true)
    try {
      await sendInterviewInvite(candidateId)
      setSent(true)
      onSent?.()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not send the invite email.'))
    } finally {
      setSending(false)
    }
  }

  const handleClose = () => {
    setPreview(null)
    setError('')
    setSent(false)
    setCopied(false)
    onClose()
  }

  const handleCopyLink = async () => {
    if (!preview?.interview_link) return
    await navigator.clipboard.writeText(preview.interview_link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (open && !preview && !loading && !error) handleOpen()

  return (
    <Modal open={open} onClose={handleClose} title="Invite to AI interview" maxWidth="max-w-lg">
      {error && <Alert>{error}</Alert>}

      {loading && <AgentLoader messages={['Generating a secure interview link…', 'Writing the invite email…']} />}

      {sent && (
        <div>
          <Alert tone="success">Sent! The candidate now has everything they need in their inbox.</Alert>
          <Button variant="secondary" className="w-full mt-2" onClick={handleClose}>
            Done
          </Button>
        </div>
      )}

      {preview && !sent && !loading && (
        <div>
          <p className="text-sm text-navy-400">
            This is exactly what the candidate will receive. The link is single-use and expires in 2 days.
          </p>

          <div className="mt-4 rounded-lg bg-navy-50 p-3">
            <code className="block break-all text-xs leading-relaxed text-navy-700">
              {preview.interview_link}
            </code>
            <Button type="button" variant="outline" className="mt-2 w-full" onClick={handleCopyLink}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>

          <div className="mt-4 rounded-lg border border-navy-50 bg-navy-50/40 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-400">Subject</p>
            <p className="mt-1 text-sm font-semibold text-navy-700">{preview.email.subject}</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-wide text-navy-400">Body</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-navy-700 leading-relaxed">{preview.email.body}</p>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSend} disabled={sending}>
              {sending ? 'Sending…' : 'Send email'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
