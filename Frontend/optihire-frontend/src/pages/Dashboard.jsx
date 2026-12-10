import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import JobCard from '../components/JobCard'
import EmptyState from '../components/EmptyState'
import NewJobModal from '../components/NewJobModal'
import DashboardHero from '../components/DashboardHero'
import { Button, Alert } from '../components/FormControls'
import { listJobs } from '../api/jobs'
import { extractErrorMessage } from '../api/client'

export default function Dashboard() {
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

  const totalCandidates = jobs?.reduce((sum, j) => sum + (j.candidates_count || 0), 0) ?? null
  const activeJobs = jobs?.filter((j) => j.status === 'active').length ?? null
  const recentJobs = jobs?.slice(0, 3) ?? []

  return (
    <div>
      <DashboardHero onNewJob={() => setModalOpen(true)} />

      {jobs && jobs.length > 0 && (
        <div className="mb-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Open roles" value={activeJobs} tone="brand" icon={<BriefcaseIconSm />} link="/jobs" />
          <StatCard label="Total jobs" value={jobs.length} tone="navy" icon={<GridIconSm />} link="/jobs" />
          <StatCard
            label="Candidates screened"
            value={totalCandidates}
            tone="success"
            icon={<UsersIconSm />}
            link="/candidates"
          />
          <StatCard label="Agents live" value="11 / 11" tone="accent" icon={<SparkIconSm />} link="/agents" />
        </div>
      )}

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
        <>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-lg font-bold text-navy-700">Recent jobs</h2>
            <Link to="/jobs" className="text-sm font-semibold text-brand-600 hover:underline">
              View all jobs →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentJobs.map((job) => (
              <JobCard key={job._id} job={job} />
            ))}
          </div>
        </>
      )}

      <NewJobModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />
    </div>
  )
}

function StatCard({ label, value, tone = 'brand', icon, link }) {
  const tones = {
    brand: 'bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-glow',
    navy: 'bg-gradient-to-br from-navy-600 to-navy-800 text-white shadow-3d',
    success: 'bg-gradient-to-br from-success to-emerald-600 text-white shadow-3d',
    accent: 'bg-gradient-to-br from-accent-500 to-accent-600 text-white shadow-accent-glow',
  }
  const content = (
    <div className="tilt-card flex items-center gap-3 rounded-xl2 border border-navy-50 bg-white p-4 shadow-card hover:shadow-pop cursor-default">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>
      <div className="min-w-0">
        <p className="font-display text-xl font-extrabold text-navy-700 leading-none">{value}</p>
        <p className="mt-1 truncate text-xs font-semibold text-navy-400">{label}</p>
      </div>
    </div>
  )
  return link ? <Link to={link}>{content}</Link> : content
}

function BriefcaseIconSm() {
  return (
    <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
      <rect x="5" y="10" width="22" height="15" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M11 10V8a2 2 0 012-2h6a2 2 0 012 2v2" stroke="currentColor" strokeWidth="2" />
      <path d="M5 16h22" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

function GridIconSm() {
  return (
    <svg width="16" height="16" viewBox="0 0 17 17" fill="none">
      <rect x="1.5" y="1.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.5" y="1.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="1.5" y="9.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.5" y="9.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

function UsersIconSm() {
  return (
    <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
      <circle cx="5.5" cy="4.5" r="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.5 12c.5-2.5 2-3.5 4-3.5s3.5 1 4 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="10.8" cy="4.9" r="1.6" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9.7 8.8c1.6-.2 2.7.6 3.1 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function SparkIconSm() {
  return (
    <svg width="16" height="16" viewBox="0 0 17 17" fill="none">
      <path
        d="M8.5 1.5l1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4L8.5 1.5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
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

function BriefcaseIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <rect x="5" y="10" width="22" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M11 10V8a2 2 0 012-2h6a2 2 0 012 2v2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 16h22" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
