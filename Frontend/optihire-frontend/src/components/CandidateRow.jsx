import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ScoreBar } from './ScoreBadge'
import StatusPill from './StatusPill'
import { deleteCandidate } from '../api/candidates'
import { extractErrorMessage } from '../api/client'

export default function CandidateRow({ candidate, jobId, onDeleted }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const resetTimerRef = useRef(null)

  useEffect(() => () => clearTimeout(resetTimerRef.current), [])

  const handleDeleteClick = (e) => {
    e.preventDefault()
    e.stopPropagation()

    if (!confirming) {
      setConfirming(true)
      resetTimerRef.current = setTimeout(() => setConfirming(false), 4000)
      return
    }

    clearTimeout(resetTimerRef.current)
    setDeleting(true)
    setError('')
    deleteCandidate(candidate._id)
      .then(() => {
        onDeleted?.(candidate._id)
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Could not delete this candidate.'))
        setConfirming(false)
        setDeleting(false)
      })
  }

  return (
    <div className="relative">
      <Link
        to={`/jobs/${jobId}/candidates/${candidate._id}`}
        className="grid grid-cols-[1.6fr_1fr_1fr_auto_auto] items-center gap-4 rounded-xl border border-navy-50 bg-white px-4 py-3.5 transition-all hover:-translate-y-0.5 hover:shadow-card"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-navy-700">{candidate.candidate_name}</p>
          <p className="truncate text-xs text-navy-400">{candidate.candidate_email}</p>
        </div>
        <ScoreBar score={candidate.match_score} band={candidate.score_band} />
        <span className="text-xs font-medium text-navy-400 truncate">{candidate.recommendation}</span>
        <StatusPill status={candidate.status} />

        <button
          type="button"
          onClick={handleDeleteClick}
          disabled={deleting}
          title={confirming ? 'Click again to permanently delete' : 'Delete candidate'}
          className={`shrink-0 rounded-lg p-2 transition-colors ${
            confirming
              ? 'bg-danger text-white hover:bg-danger/90'
              : 'text-navy-300 hover:bg-danger/10 hover:text-danger'
          }`}
        >
          {deleting ? <SpinnerIcon /> : confirming ? <ConfirmLabel /> : <TrashIcon />}
        </button>
      </Link>

      {error && (
        <p className="mt-1.5 px-1 text-xs font-semibold text-danger">{error}</p>
      )}
    </div>
  )
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <path
        d="M2.5 4.5h10M5.8 4.5V3a1 1 0 011-1h1.4a1 1 0 011 1v1.5M11.5 4.5l-.6 8a1.2 1.2 0 01-1.2 1.1H5.3a1.2 1.2 0 01-1.2-1.1l-.6-8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ConfirmLabel() {
  return <span className="whitespace-nowrap px-1 text-xs font-bold">Confirm?</span>
}

function SpinnerIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" className="animate-spin">
      <circle cx="7.5" cy="7.5" r="6" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.25" />
      <path d="M13.5 7.5a6 6 0 00-6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
