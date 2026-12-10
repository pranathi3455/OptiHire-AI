import PageHeader from '../components/PageHeader'
import { SparkleBadge } from '../components/HeaderIllustrations'

const AGENTS = [
  {
    n: 1,
    name: 'JD Parser',
    tagline: 'Turns raw job text into structured data',
    detail:
      "Reads a pasted or uploaded job description and extracts the title, seniority, required and nice-to-have skills, responsibilities, and experience level as clean structured JSON.",
    status: 'live',
  },
  {
    n: 2,
    name: 'Resume Screener',
    tagline: 'Scores a resume against the job',
    detail:
      'Compares a candidate resume to a job\'s required skills and returns a 0-100 match score, a score band, matched and missing skills, real extracted years of experience, and a plain-language recommendation.',
    status: 'live',
  },
  {
    n: 3,
    name: 'Interview Question Generator',
    tagline: 'Writes 10 personalized questions',
    detail:
      'Builds on the Resume Screener\'s output to generate 3 technical, 3 behavioral, 2 gap-focused, and 2 real coding questions — tailored to this specific candidate\'s strengths, gaps, and claimed skills.',
    status: 'live',
  },
  {
    n: 4,
    name: 'Email Sender',
    tagline: 'Sends a warm shortlist invite',
    detail:
      "Drafts and delivers a personalized shortlist or rejection email under your company's name, without revealing interview questions in advance.",
    status: 'live',
  },
  {
    n: 5,
    name: 'Answer Evaluator',
    tagline: 'Scores interview answers',
    detail:
      'Evaluates spoken, written, and coding interview answers on one consistent scale, rating communication and technical clarity, to produce a final hiring recommendation.',
    status: 'live',
  },
  {
    n: 6,
    name: 'AI Interviewer',
    tagline: 'Conducts a voice interview',
    detail:
      "Speaks a candidate's questions aloud and captures their spoken or typed answers as text, using browser speech APIs.",
    status: 'live',
  },
  {
    n: 7,
    name: 'Scheduler',
    tagline: 'Decides the next step',
    detail:
      "Based on the Answer Evaluator's recommendation and role seniority, decides whether to book another round or close out the candidate, and sends the notification.",
    status: 'live',
  },
  {
    n: 8,
    name: 'Hiring Copilot',
    tagline: 'Chat-based analysis, grounded in real data',
    detail:
      "Answers recruiter questions like \"who are the top candidates\" or \"why was X rejected\" by pulling this company's actual jobs and candidates from the database and reasoning only over that real data — it's never allowed to invent a name, score, or reason.",
    status: 'live',
  },
  {
    n: 9,
    name: 'Risk Detector',
    tagline: 'Flags real hiring risks in a resume',
    detail:
      'Extracts evidence-backed risk signals — job-hopping patterns, notice period, stated salary expectations, missing certifications, skills/experience mismatches — directly from resume text. Only flags what the resume actually states; never guesses a number that isn\'t there.',
    status: 'live',
  },
  {
    n: 10,
    name: 'Offer & Scheduling Assistant',
    tagline: 'Writes offer, scheduling, and reminder emails',
    detail:
      'Generates the content for job offers, interview time-slot proposals, confirmations, and reschedule notices — delivery still goes through the same Gmail pipeline as every other email in the app.',
    status: 'live',
  },
  {
    n: 11,
    name: 'Candidate Rediscovery',
    tagline: 'Re-screens your whole database against a new role',
    detail:
      'Reuses the Resume Screener\'s real scoring logic to re-score every other candidate\'s stored resume against a newly created job\'s requirements — genuine match scores, not keyword fuzzy-matching, surfacing candidates you already have on file.',
    status: 'live',
  },
]

export default function AgentsOverview() {
  return (
    <div>
      <PageHeader
        eyebrow={`${AGENTS.length} agents, one pipeline`}
        title="The agent pipeline"
        subtitle="Every job posting and every candidate moves through this assembly line. Each agent does exactly one job, in natural language, then hands its output to the next."
        illustration={<SparkleBadge />}
      />

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {AGENTS.map((agent) => (
          <div
            key={agent.n}
            className={`tilt-card relative flex flex-col overflow-hidden rounded-xl2 border bg-white p-5 ${
              agent.status === 'live'
                ? 'border-brand-100 shadow-glow hover:shadow-glow-lg'
                : 'border-navy-50 shadow-card hover:shadow-pop'
            }`}
          >
            {agent.status === 'live' && (
              <span className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
            )}
            <div className="flex items-start justify-between">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold ${
                  agent.status === 'live'
                    ? 'bg-brand-gradient text-white shadow-glow'
                    : 'bg-navy-50 text-navy-400'
                }`}
              >
                {agent.n}
              </span>
              {agent.status === 'live' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-text">
                  <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse-soft" />
                  Live
                </span>
              ) : (
                <span className="rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-400">
                  Planned
                </span>
              )}
            </div>

            <h3 className="mt-3 font-display text-base font-bold text-navy-700">{agent.name}</h3>
            <p className="mt-0.5 text-sm font-semibold text-brand-600">{agent.tagline}</p>
            <p className="mt-2.5 text-sm text-navy-400 leading-relaxed flex-1">{agent.detail}</p>

            {agent.n < AGENTS.length && agent.n % 3 !== 0 && (
              <ArrowConnector className="hidden lg:block absolute -right-4 top-1/2 -translate-y-1/2 z-10" />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function ArrowConnector({ className }) {
  return (
    <svg width="20" height="14" viewBox="0 0 20 14" fill="none" className={className}>
      <path d="M1 7h16M13 2l5 5-5 5" stroke="#B7D0F8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}