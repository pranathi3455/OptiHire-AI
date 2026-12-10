import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { CandidatesBadge } from '../components/HeaderIllustrations'
import EmptyState from '../components/EmptyState'
import StatusPill from '../components/StatusPill'
import { ScoreBar } from '../components/ScoreBadge'
import { Alert } from '../components/FormControls'
import { listCandidates } from '../api/candidates'
import { listJobs } from '../api/jobs'
import { extractErrorMessage } from '../api/client'

export default function Candidates() {
  const [candidates, setCandidates] = useState(null)
  const [jobsById, setJobsById] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    setError('')
    Promise.all([listCandidates(), listJobs()])
      .then(([candidatesData, jobsData]) => {
        setCandidates(candidatesData.candidates)
        const map = {}
        jobsData.jobs.forEach((j) => {
          map[j._id] = j.title
        })
        setJobsById(map)
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load your candidates.')))
  }, [])

  const sorted = useMemo(
    () => (candidates ? [...candidates].sort((a, b) => (b.match_score || 0) - (a.match_score || 0)) : null),
    [candidates]
  )

  return (
    <div>
      <PageHeader
        eyebrow="Everyone in the pipeline"
        title="Candidates"
        subtitle="Every resume Agent 2 has screened, across every job, ranked by match score."
        illustration={<CandidatesBadge />}
      />

      {error && <Alert>{error}</Alert>}

      {sorted === null && !error && (
        <div className="space-y-2.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-white border border-navy-50 animate-pulse-soft" />
          ))}
        </div>
      )}

      {sorted?.length === 0 && (
        <EmptyState
          title="No candidates yet"
          subtitle="Screen a resume against one of your jobs to see candidates show up here."
        />
      )}

      {sorted?.length > 0 && (
        <div className="space-y-2.5">
          {sorted.map((c) => (
            <Link
              key={c._id}
              to={`/jobs/${c.job_id}/candidates/${c._id}`}
              className="tilt-card grid grid-cols-1 sm:grid-cols-[1.6fr_1fr_1fr_auto] items-center gap-3 sm:gap-4 rounded-xl border border-navy-50 bg-white px-4 py-3.5 shadow-card hover:shadow-pop"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-700">{c.candidate_name}</p>
                <p className="truncate text-xs text-navy-400">
                  {jobsById[c.job_id] || 'Unknown role'}
                </p>
              </div>
              <ScoreBar score={c.match_score} band={c.score_band} />
              <span className="text-xs font-medium text-navy-400 truncate">{c.recommendation}</span>
              <StatusPill status={c.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
