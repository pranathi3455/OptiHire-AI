import { Link } from 'react-router-dom'
import CollaborationIllustration from '../components/CollaborationIllustration'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'

const AGENTS = [
  ['JD Parser', 'Turns a raw job description into structured data — title, skills, experience, responsibilities.'],
  ['Resume Screener', "Scores a candidate's resume against the job's required skills, 0-100, and extracts real years of experience."],
  ['Interview Question Generator', 'Writes 10 personalized questions — technical, behavioral, gap-focused, and 2 real coding problems.'],
  ['Email Sender', "Drafts and delivers a shortlist or rejection email under your company's name."],
  ['Answer Evaluator', 'Scores interview answers — spoken, written, or coded — on one consistent scale.'],
  ['AI Interviewer', 'Sends candidates a secure link to a self-serve, timed interview — no login needed.'],
  ['Scheduler', 'Decides the next step from the evaluation and role seniority, then notifies the candidate.'],
  ['Hiring Copilot', "Answers a recruiter's questions in chat, grounded only in this company's real jobs and candidates."],
  ['Risk Detector', 'Flags evidence-backed hiring risks — job-hopping, missing certifications, salary mismatch — straight from the resume.'],
  ['Offer & Scheduling Assistant', 'Writes offer, interview slot, confirmation, and reminder emails.'],
  ['Candidate Rediscovery', "Re-screens your existing candidates against a brand-new role, using the Resume Screener's real scoring."],
]

const STACK = [
  ['Backend', 'Python + Flask'],
  ['Database', 'MongoDB Atlas'],
  ['AI', 'AI powered model'],
  ['Frontend', 'React + Vite + Tailwind CSS'],
  ['Auth', 'JWT + bcrypt + OTP + Google Sign-In'],
  ['Email', 'Gmail SMTP'],
]

const STATS = [
  ['11', 'AI agents'],
  ['100%', 'Multi-tenant'],
  ['20 min', 'Interview time limit'],
  ['2 day', 'Invite link expiry'],
]

const JOURNEY = [
  ['Foundation', 'Auth, multi-tenancy, and the JD Parser + Resume Screener agents.'],
  ['Core pipeline', 'Question Generator and Email Sender complete the first four agents end to end.'],
  ['Evaluation & scheduling', 'Answer Evaluator and Scheduler add real hiring-decision logic.'],
  ['Candidate-facing interviews', 'A secure, self-serve interview link replaces an in-app-only flow — with a timer, malpractice safeguards, and link expiry.'],
  ['Conversational hiring', 'The Hiring Copilot lets a recruiter just ask — "who are the top candidates," "why was X rejected" — grounded strictly in real data, plus one-click shortlisting and side-by-side candidate comparison.'],
  ['Operational depth', 'Real offer tracking, a conflict-aware interview scheduling planner, and internal recruiter notes, ratings, and interviewer tagging.'],
  ['Data-driven hiring', 'A real analytics dashboard with funnel and offer charts, hiring recommendations computed from actual pipeline data, a searchable question library, and cross-role candidate rediscovery.'],
]

const PLATFORM_FEATURES = [
  ['Recruiter Analytics', 'Real funnel and offer-outcome charts, computed live from your own jobs and candidates — no invented metrics.'],
  ['Candidate Comparison', 'Pick any candidates across jobs and compare their real scores, skills, and interview results side by side.'],
  ['Smart Hiring Recommendations', 'Flags like "only 3 qualified candidates" or "candidates waiting 7+ days" — computed from real thresholds, not guesses.'],
  ['Interview Question Library', 'A searchable, editable bank of your own questions, separate from what the AI generates per candidate.'],
  ['Smart Interview Planner', 'Propose time slots, get a real double-booking check against your own confirmed interviews, send reminders.'],
  ['Recruiter Notes & Ratings', 'Internal notes, 5-star ratings, and interviewer tags on every candidate.'],
]

export default function AboutUs() {
  const { company } = useAuth()

  return (
    <div>
      {/* Hero */}
      <div className="relative mb-8 overflow-hidden rounded-xl2 bg-hero-gradient px-6 py-10 sm:px-10">
        <div className="absolute inset-0 bg-mesh-glow opacity-70" />
        <div className="blob h-56 w-56 bg-accent-500 -top-16 -right-10 animate-float-slow" />
        <div className="blob h-40 w-40 bg-cyan-500 bottom-0 left-10 animate-float" />

        <div className="relative grid gap-8 sm:grid-cols-2 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/90 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-soft" />
              About this project
            </span>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight">
              An assembly line for recruitment
            </h1>
            <p className="mt-3 text-sm text-white/70 leading-relaxed max-w-md">
              OptiHire AI automates hiring using a pipeline of specialized agents — one job description
              in, one fully evaluated, scheduled candidate out. No single agent tries to do everything.
            </p>
          </div>
          <div className="hidden sm:block">
            <CollaborationIllustration />
          </div>
        </div>

        <div className="relative mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATS.map(([value, label]) => (
            <div key={label} className="rounded-xl bg-white/10 backdrop-blur-sm px-4 py-3 text-center">
              <p className="font-display text-xl font-extrabold text-white">{value}</p>
              <p className="mt-0.5 text-xs font-semibold text-white/70">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">What this is</h2>
        <p className="mt-3 text-sm text-navy-700 leading-relaxed">
          OptiHire AI automates recruitment for a company's Talent Acquisition team using a pipeline of
          specialized AI agents — each responsible for exactly one job, like stations on an assembly line.
          A job description goes in one end; a fully evaluated, scheduled candidate comes out the other.
          No single agent tries to do everything, which keeps the system predictable, debuggable, and easy
          to extend one piece at a time.
        </p>
        <p className="mt-3 text-sm text-navy-700 leading-relaxed">
          It's built as a genuine multi-tenant SaaS platform: multiple companies can sign up and use it
          independently, each with completely isolated data, secured by a company_id scope enforced on
          every single database query.
        </p>
      </div>

      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">The eleven agents</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {AGENTS.map(([name, desc], i) => (
            <div key={name} className="tilt-card flex gap-3 rounded-lg p-2 -m-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-600">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-semibold text-navy-700">{name}</p>
                <p className="mt-0.5 text-sm text-navy-400 leading-snug">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">Why an "agent" and not just a function</h2>
        <p className="mt-3 text-sm text-navy-700 leading-relaxed">
          A normal function might check <code className="rounded bg-navy-50 px-1.5 py-0.5 text-xs">score &gt; 50</code>.
          An agent reads a resume and a job description in natural language and decides "this candidate is a
          strong match because of X, Y, Z" — that reasoning step, done by an LLM rather than fixed logic, is
          what makes it an agent rather than a script.
        </p>
      </div>

      {/* Platform features — deliberately separate from the agent list above */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">Beyond the agent pipeline</h2>
        <p className="mt-2 text-sm text-navy-400 leading-relaxed">
          Not everything in OptiHire is an LLM call — some of the most useful features are just honest,
          real computation on top of the pipeline's data.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {PLATFORM_FEATURES.map(([name, desc]) => (
            <div key={name} className="rounded-lg bg-navy-50/60 px-4 py-3">
              <p className="text-sm font-semibold text-navy-700">{name}</p>
              <p className="mt-0.5 text-sm text-navy-400 leading-snug">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Project journey */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">How it was built</h2>
        <div className="mt-5 space-y-0">
          {JOURNEY.map(([title, desc], i) => (
            <div key={title} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-xs font-bold text-white">
                  {i + 1}
                </span>
                {i < JOURNEY.length - 1 && <span className="w-0.5 flex-1 min-h-[24px] bg-navy-50" />}
              </div>
              <div className="pb-5">
                <p className="text-sm font-semibold text-navy-700">{title}</p>
                <p className="mt-0.5 text-sm text-navy-400 leading-snug">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Built by — honest single creator, not a fabricated team */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">Built by</h2>
        <div className="mt-4 flex items-center gap-4">
          <Avatar name={company?.company_name || 'Builder'} logoUrl={company?.company_logo_url} size={64} />
          <div>
            <p className="text-sm font-bold text-navy-700">{company?.full_name || company?.company_name || 'You'}</p>
            <p className="text-sm text-navy-400">Creator &amp; full-stack developer</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-navy-700 leading-relaxed">
          Designed and built end to end — backend agents, database design, authentication, and this
          frontend — as a hands-on way to learn how a real multi-agent AI product fits together.
        </p>
      </div>

      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">Tech stack</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {STACK.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-navy-50/60 px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-navy-400">{label}</p>
              <p className="mt-1 text-sm font-semibold text-navy-700">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Closing CTA */}
      <div className="relative mt-6 overflow-hidden rounded-xl2 bg-hero-gradient px-6 py-9 sm:px-10 text-center">
        <div className="absolute inset-0 bg-mesh-glow opacity-70" />
        <div className="blob h-48 w-48 bg-accent-500 -bottom-16 left-10 animate-float-slow" />
        <div className="blob h-32 w-32 bg-cyan-500 top-0 right-10 animate-float" />
        <div className="relative">
          <h2 className="font-display text-2xl font-extrabold text-white">See the pipeline in action</h2>
          <p className="mt-2 text-sm text-white/70 max-w-md mx-auto">
            Every agent above is live and working on real jobs and candidates in your dashboard right now.
          </p>
          <Link
            to="/dashboard"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-navy-700 shadow-pop hover:bg-white/90 transition-colors"
          >
            Go to dashboard →
          </Link>
        </div>
      </div>
    </div>
  )
}