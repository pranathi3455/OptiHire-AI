import { useEffect, useState } from 'react'
import { listPipelineEvents, getJobPipeline } from '../api/pipeline'
import { listJobs } from '../api/jobs'
import { extractErrorMessage } from '../api/client'
import { Alert } from '../components/FormControls'
import EmptyState from '../components/EmptyState'
import PageHeader from '../components/PageHeader'
import { CandidatesBadge } from '../components/HeaderIllustrations'

const AGENT_LABELS = {
  jd_parser: 'JD Parser',
  resume_screener: 'Resume Screener',
  question_generator: 'Question Generator',
  email_sender: 'Email Sender',
  answer_evaluator: 'Answer Evaluator',
}

function formatTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export default function Pipeline() {
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')

  const [jobs, setJobs] = useState([])
  const [selectedJobId, setSelectedJobId] = useState('')
  const [funnel, setFunnel] = useState(null)
  const [funnelError, setFunnelError] = useState('')

  useEffect(() => {
    listPipelineEvents(50)
      .then((data) => setEvents(data.events))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load pipeline activity.')))

    listJobs()
      .then((data) => {
        setJobs(data.jobs)
        if (data.jobs?.length) setSelectedJobId(data.jobs[0]._id)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!selectedJobId) return
    setFunnel(null)
    setFunnelError('')
    getJobPipeline(selectedJobId)
      .then(setFunnel)
      .catch((err) => setFunnelError(extractErrorMessage(err, 'Could not load the funnel for this job.')))
  }, [selectedJobId])

  return (
    <div>
      <PageHeader
        eyebrow="Live activity"
        title="Pipeline"
        subtitle="A live audit trail of what every agent has done."
        illustration={<CandidatesBadge />}
      />

      {/* Funnel */}
      {jobs.length > 0 && (
        <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-navy-700">Candidate funnel</h2>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="rounded-lg border border-navy-100 bg-white px-3 py-1.5 text-sm font-semibold text-navy-700 outline-none focus:border-brand-500"
            >
              {jobs.map((j) => (
                <option key={j._id} value={j._id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>

          {funnelError && <div className="mt-3"><Alert>{funnelError}</Alert></div>}

          {!funnel && !funnelError && (
            <div className="mt-4 h-16 rounded-lg bg-navy-50 animate-pulse-soft" />
          )}

          {funnel && (
            <div className="mt-5 grid grid-cols-3 gap-3">
              <FunnelStage label="Screened" value={funnel.candidate_funnel.screened} tone="brand" />
              <FunnelStage label="Questions generated" value={funnel.candidate_funnel.questions_generated} tone="warn" />
              <FunnelStage label="Invited" value={funnel.candidate_funnel.invited} tone="success" />
            </div>
          )}
        </div>
      )}

      {/* Event log */}
      <div className="mt-6">
        <h2 className="mb-3 font-display text-base font-bold text-navy-700">Recent activity</h2>

        {error && <Alert>{error}</Alert>}

        {events === null && !error && (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-white border border-navy-50 animate-pulse-soft" />
            ))}
          </div>
        )}

        {events?.length === 0 && (
          <EmptyState title="No activity yet" subtitle="Actions from every agent will show up here as they run." />
        )}

        {events?.length > 0 && (
          <div className="overflow-hidden rounded-xl2 border border-navy-50 bg-white shadow-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-50 text-left text-xs font-bold uppercase tracking-wide text-navy-400">
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e._id} className="border-b border-navy-50 last:border-0">
                    <td className="px-4 py-3 font-semibold text-navy-700">
                      {AGENT_LABELS[e.agent_name] || e.agent_name}
                    </td>
                    <td className="px-4 py-3 text-navy-400">{e.action}</td>
                    <td className="px-4 py-3 text-navy-400">{formatTime(e.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function FunnelStage({ label, value, tone }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    warn: 'bg-warn-bg text-warn-text',
    success: 'bg-success-bg text-success-text',
  }
  return (
    <div className={`rounded-xl px-4 py-4 text-center ${tones[tone]}`}>
      <p className="font-display text-2xl font-extrabold">{value ?? 0}</p>
      <p className="mt-1 text-xs font-semibold">{label}</p>
    </div>
  )
}
