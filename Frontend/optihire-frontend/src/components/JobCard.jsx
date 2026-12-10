import { Link } from 'react-router-dom'
import StatusPill from './StatusPill'

function formatDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return iso
  }
}

export default function JobCard({ job }) {
  return (
    <Link
      to={`/jobs/${job._id}`}
      className="tilt-card group relative block overflow-hidden rounded-xl2 border border-navy-50 bg-white p-5 shadow-card hover:shadow-glow-lg"
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-brand-gradient opacity-0 transition-opacity group-hover:opacity-100" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow">
            <BriefcaseIconMini />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-navy-700 group-hover:text-brand-600 transition-colors truncate">
              {job.title}
            </h3>
            <p className="mt-0.5 text-sm text-navy-400 truncate">
              {job.seniority} · {job.employment_type} · {job.location}
            </p>
          </div>
        </div>
        <StatusPill status={job.status} />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-navy-50 pt-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700">
          <UsersIcon />
          {job.candidates_count ?? 0} candidate{job.candidates_count === 1 ? '' : 's'}
        </span>
        <span className="text-xs text-navy-400">{formatDate(job.created_at)}</span>
      </div>
    </Link>
  )
}

function BriefcaseIconMini() {
  return (
    <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
      <rect x="5" y="10" width="22" height="15" rx="2.5" stroke="currentColor" strokeWidth="2.2" />
      <path d="M11 10V8a2 2 0 012-2h6a2 2 0 012 2v2" stroke="currentColor" strokeWidth="2.2" />
      <path d="M5 16h22" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <circle cx="5.5" cy="4.5" r="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.5 12c.5-2.5 2-3.5 4-3.5s3.5 1 4 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="10.8" cy="4.9" r="1.6" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9.7 8.8c1.6-.2 2.7.6 3.1 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}
