import { useEffect, useState } from 'react'
import JobCard from '../components/JobCard'
import EmptyState from '../components/EmptyState'
import NewJobModal from '../components/NewJobModal'
import PageHeader from '../components/PageHeader'
import { BriefcaseBadge } from '../components/HeaderIllustrations'
import { Button, Alert } from '../components/FormControls'
import { listJobs } from '../api/jobs'
import { extractErrorMessage } from '../api/client'

export default function Jobs() {
  const [jobs, setJobs] = useState(null)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)

  const load = async () => {
    setError('')
    try {
      const data = await listJobs()
      setJobs(data.jobs)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load your jobs.'))
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div>
      <PageHeader
        eyebrow="Every open role"
        title="Jobs"
        subtitle="Paste or upload a job description and Agent 1 turns it into a structured, searchable role in seconds."
        illustration={<BriefcaseBadge />}
        action={
          <Button onClick={() => setModalOpen(true)} className="!bg-none !bg-white !text-navy-700 !shadow-pop hover:!bg-white/90">
            <PlusIcon /> New job
          </Button>
        }
      />

      {error && <Alert>{error}</Alert>}

      {jobs === null && !error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-36 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />
          ))}
        </div>
      )}

      {jobs?.length === 0 && (
        <EmptyState
          icon={<BriefcaseIcon />}
          title="No jobs yet"
          subtitle="Create your first job to let Agent 1 parse the description and kick off your pipeline."
          action={<Button onClick={() => setModalOpen(true)}>+ New job</Button>}
        />
      )}

      {jobs?.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobs.map((job) => (
            <JobCard key={job._id} job={job} />
          ))}
        </div>
      )}

      <NewJobModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />
    </div>
  )
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M7 1.5V12.5M1.5 7H12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function BriefcaseIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <rect x="5" y="10" width="22" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M11 10V8a2 2 0 012-2h6a2 2 0 012 2v2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 16h22" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
