import { useAuth } from '../context/AuthContext'
import { Button } from './FormControls'

export default function DashboardHero({ onNewJob }) {
  const { company } = useAuth()
  const firstName = company?.full_name ? company.full_name.split(' ')[0] : company?.company_name || 'there'

  return (
    <div className="relative mb-8 overflow-hidden rounded-xl2 bg-hero-gradient px-6 py-10 sm:px-10 sm:py-12 shadow-glow-lg">
      {/* decorative mesh + blobs */}
      <div className="absolute inset-0 bg-mesh-glow" />
      <div className="blob h-56 w-56 bg-accent-500 -top-16 -right-10 animate-float-slow" />
      <div className="blob h-40 w-40 bg-cyan-500 bottom-0 left-1/3 animate-float" />

      <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/90 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-soft" />
            AI recruitment pipeline
          </span>
          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight">
            Hello, <span className="text-gradient">{firstName}</span>
          </h1>
          {company?.company_name && (
            <p className="mt-1 text-sm font-semibold text-white/60">{company.company_name}</p>
          )}
          <p className="mt-3 text-sm sm:text-base text-white/70 leading-relaxed">
            From a raw job description to a shortlisted candidate — let the agents handle the
            busywork while you make the calls.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={onNewJob} className="!bg-none !bg-white !text-navy-700 !shadow-pop hover:!bg-white/90">
              <PlusIcon /> Create a new job
            </Button>
          </div>
        </div>

        <PipelineIllustration className="hidden md:block shrink-0" />
      </div>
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

function PipelineIllustration({ className = '' }) {
  return (
    <div className={`relative h-40 w-64 ${className}`}>
      <div className="absolute left-0 top-6 w-44 rotate-[-6deg] rounded-xl bg-white/95 p-3 shadow-3d animate-float-slow">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <DocIcon />
          </span>
          <div className="min-w-0">
            <div className="h-2 w-20 rounded-full bg-navy-100" />
            <div className="mt-1.5 h-1.5 w-14 rounded-full bg-navy-50" />
          </div>
        </div>
      </div>

      <div className="absolute right-0 top-0 w-40 rotate-[5deg] rounded-xl bg-white/95 p-3 shadow-3d animate-float">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-success-bg text-success-text">
            <CheckIcon />
          </span>
          <div className="min-w-0">
            <div className="h-2 w-16 rounded-full bg-navy-100" />
            <div className="mt-1.5 h-1.5 w-10 rounded-full bg-navy-50" />
          </div>
        </div>
      </div>

      <div className="absolute left-10 bottom-0 w-36 rotate-[3deg] rounded-xl bg-white/95 p-3 shadow-3d animate-float-slow">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-50 text-accent-600">
            <SparkleIcon />
          </span>
          <div className="min-w-0">
            <div className="h-2 w-14 rounded-full bg-navy-100" />
            <div className="mt-1.5 h-1.5 w-9 rounded-full bg-navy-50" />
          </div>
        </div>
      </div>
    </div>
  )
}

function DocIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <path d="M4 1.5h5l3 3v9h-8v-12z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M9 1.5v3h3" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M5.5 8h4M5.5 10.3h4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <circle cx="7.5" cy="7.5" r="6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M4.8 7.6l1.8 1.8 3.6-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SparkleIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 17 17" fill="none">
      <path
        d="M8.5 1.5l1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4L8.5 1.5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}
