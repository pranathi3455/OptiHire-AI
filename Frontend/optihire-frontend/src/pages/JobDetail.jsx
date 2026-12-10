import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getJob, shortlistTopCandidates, rediscoverCandidates, inviteRediscoveredCandidate } from '../api/jobs'
import { listCandidates } from '../api/candidates'
import { extractErrorMessage } from '../api/client'
import { Button, Alert } from '../components/FormControls'
import StatusPill from '../components/StatusPill'
import CandidateRow from '../components/CandidateRow'
import EmptyState from '../components/EmptyState'
import ScreenCandidateModal from '../components/ScreenCandidateModal'
import CandidateLeaderboard from '../components/CandidateLeaderboard'

export default function JobDetail() {
  const { jobId } = useParams()
  const [job, setJob] = useState(null)
  const [candidates, setCandidates] = useState(null)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [rediscoverResult, setRediscoverResult] = useState(null)
  const [rediscoverLoading, setRediscoverLoading] = useState(false)
  const [rediscoverError, setRediscoverError] = useState('')
  const [invitingId, setInvitingId] = useState(null)
  const [invitedIds, setInvitedIds] = useState([])

  const loadCandidates = async () => {
    try {
      const data = await listCandidates(jobId)
      setCandidates(data.candidates)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load candidates for this job.'))
    }
  }

  const [shortlisting, setShortlisting] = useState(false)
  const [shortlistResult, setShortlistResult] = useState(null)

  const handleShortlistTop = async () => {
    setShortlisting(true)
    setShortlistResult(null)
    try {
      const data = await shortlistTopCandidates(jobId, 20)
      setShortlistResult({ success: true, message: data.message })
      await loadCandidates()
    } catch (err) {
      setShortlistResult({
        success: false,
        message: extractErrorMessage(err, 'Could not shortlist candidates.'),
      })
    } finally {
      setShortlisting(false)
    }
  }

  useEffect(() => {
    setError('')
    setJob(null)
    setCandidates(null)
    getJob(jobId)
      .then(setJob)
      .catch((err) => setError(extractErrorMessage(err, 'Could not load this job.')))
    loadCandidates()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  const handleRediscover = async () => {
    setRediscoverError('')
    setRediscoverLoading(true)
    try {
      const data = await rediscoverCandidates(jobId)
      setRediscoverResult(data)
      setInvitedIds([])
    } catch (err) {
      setRediscoverError(extractErrorMessage(err, 'Could not check for matching candidates.'))
    } finally {
      setRediscoverLoading(false)
    }
  }

  const handleInvite = async (candidateId) => {
    setInvitingId(candidateId)
    setRediscoverError('')
    try {
      await inviteRediscoveredCandidate(jobId, candidateId)
      setInvitedIds((prev) => [...prev, candidateId])
      loadCandidates()
    } catch (err) {
      setRediscoverError(extractErrorMessage(err, 'Could not add this candidate to the pipeline.'))
    } finally {
      setInvitingId(null)
    }
  }

  if (error && !job) {
    return <Alert>{error}</Alert>
  }

  if (!job) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 rounded bg-white animate-pulse-soft" />
        <div className="h-40 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />
      </div>
    )
  }

  return (
    <div>
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-400 hover:text-brand-600">
        <BackIcon /> All jobs
      </Link>

      <div className="rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-navy-700">{job.title}</h1>
            <p className="mt-1 text-sm text-navy-400">
              {job.seniority} · {job.employment_type} · {job.location} · {job.min_experience_years}+ yrs experience
            </p>
          </div>
          <StatusPill status={job.status} />
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Required skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {job.required_skills?.map((s) => (
                <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                  {s}
                </span>
              ))}
            </div>
          </div>
          {job.nice_to_have_skills?.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Nice to have</h3>
              <div className="flex flex-wrap gap-1.5">
                {job.nice_to_have_skills.map((s) => (
                  <span key={s} className="rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-400">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 rounded-lg bg-navy-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-navy-700">Check your existing database for this role</p>
              <p className="text-xs text-navy-400">
                Re-scores every other candidate's resume against this job's requirements — real scores, not keyword matching.
              </p>
            </div>
            <Button variant="secondary" onClick={handleRediscover} disabled={rediscoverLoading} type="button">
              {rediscoverLoading ? 'Scanning…' : 'Find matching candidates'}
            </Button>
          </div>

          {rediscoverError && <div className="mt-3"><Alert>{rediscoverError}</Alert></div>}

          {rediscoverResult && (
            <div className="mt-3">
              <p className="text-sm font-semibold text-navy-700">
                {rediscoverResult.total_scanned} existing candidates analyzed — {rediscoverResult.message}
              </p>
              {rediscoverResult.matches.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-success-bg px-2.5 py-1 text-success-text">
                    {rediscoverResult.breakdown.highly_qualified} highly qualified
                  </span>
                  <span className="rounded-full bg-warn-bg px-2.5 py-1 text-warn-text">
                    {rediscoverResult.breakdown.moderate} moderate
                  </span>
                  <span className="rounded-full bg-navy-50 px-2.5 py-1 text-navy-400">
                    {rediscoverResult.breakdown.low} low
                  </span>
                </div>
              )}
              {rediscoverResult.scan_capped && (
                <p className="mt-2 text-xs text-navy-400">
                  Scanned the {rediscoverResult.total_scanned} most recent other candidates (capped for speed).
                </p>
              )}
              {rediscoverResult.matches.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {rediscoverResult.matches.map((m) => {
                    const invited = invitedIds.includes(m.candidate_id)
                    return (
                      <div key={m.candidate_id} className="flex items-center justify-between gap-3 rounded-lg border border-navy-50 bg-white px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-navy-700">{m.candidate_name}</p>
                          <p className="text-xs text-navy-400">Originally applied to: {m.original_job_title}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                            {m.new_match_score}%
                          </span>
                          <Button
                            variant={invited ? 'ghost' : 'secondary'}
                            disabled={invited || invitingId === m.candidate_id}
                            onClick={() => handleInvite(m.candidate_id)}
                            type="button"
                          >
                            {invited ? 'Added ✓' : invitingId === m.candidate_id ? 'Adding…' : 'Invite to apply'}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {job.responsibilities?.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Responsibilities</h3>
            <ul className="space-y-1.5">
              {job.responsibilities.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-navy-700">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-400" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-bold text-navy-700">
          Candidates {candidates ? `(${candidates.length})` : ''}
        </h2>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleShortlistTop}
            disabled={shortlisting || !candidates?.length}
            className="!bg-white !text-navy-700 !border !border-navy-100 hover:!bg-navy-50"
          >
            <BoltIcon /> {shortlisting ? 'Shortlisting…' : 'Shortlist top 20'}
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <PlusIcon /> Screen new candidate
          </Button>
        </div>
      </div>

      {shortlistResult && (
        <div
          className={`mt-3 rounded-lg border px-4 py-2.5 text-sm font-semibold ${
            shortlistResult.success
              ? 'border-brand-100 bg-brand-50 text-brand-700'
              : 'border-danger/30 bg-danger/10 text-danger'
          }`}
        >
          {shortlistResult.message}
        </div>
      )}
      <div className="mt-4">
        {error && candidates === null && <Alert>{error}</Alert>}

        {candidates === null && !error && (
          <div className="space-y-2.5">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-white border border-navy-50 animate-pulse-soft" />
            ))}
          </div>
        )}

        {candidates?.length === 0 && (
          <EmptyState
            title="No candidates screened yet"
            subtitle="Screen a resume against this job to let Agent 2 generate a match score."
            action={<Button onClick={() => setModalOpen(true)}>+ Screen new candidate</Button>}
          />
        )}

        {candidates?.length > 1 && <CandidateLeaderboard candidates={candidates} jobId={jobId} />}

        
        {candidates?.length > 0 && (
          <div className="space-y-2.5">
            {candidates.map((c) => (
              <CandidateRow
                key={c._id}
                candidate={c}
                jobId={jobId}
                onDeleted={(deletedId) =>
                  setCandidates((prev) => prev.filter((cand) => cand._id !== deletedId))
                }
              />
            ))}
          </div>
        )}
      </div>

      <ScreenCandidateModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        jobId={jobId}
        onScreened={loadCandidates}
      />
    </div>
  )
}

function BackIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M8.5 2.5L3.5 7l5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M7 1.5V12.5M1.5 7H12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function BoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M7.5 1L2.5 8h3.2L6 13l5-7H7.8L7.5 1z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}
