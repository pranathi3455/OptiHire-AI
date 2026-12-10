// components/Illustrations.jsx
// Extends the existing illustration language from HeaderIllustrations.jsx
// (line-art icon on a white 3D card, floating gradient corner badge) into
// larger, content-supporting moments: the animated agent pipeline for About
// Us, and the avatar upload badge + tab icons for Settings.

const AGENT_ICON_PATHS = {
  parser: (
    <path d="M7 3.5h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4.5a1 1 0 011-1z M14 3.5v4h4 M9.5 13h5 M9.5 16h5 M9.5 10h2.5" />
  ),
  screener: (
    <>
      <circle cx="10" cy="10" r="6" />
      <path d="M14.3 14.3L19 19" />
    </>
  ),
  questions: (
    <path d="M4 5.5h16a1 1 0 011 1V15a1 1 0 01-1 1H10l-4.5 4V16H4a1 1 0 01-1-1V6.5a1 1 0 011-1z M13 14.7h.01 M11.3 9.2a1.7 1.7 0 113.2 1.1c-.4.7-1.5.9-1.5 2.1" />
  ),
  email: (
    <path d="M4 6.5h16a1 1 0 011 1V17a1 1 0 01-1 1H4a1 1 0 01-1-1V7.5a1 1 0 011-1z M3.4 7.2L12 13.5l8.6-6.3" />
  ),
  evaluator: (
    <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5z" />
  ),
  interviewer: (
    <path d="M12 3.5a3 3 0 013 3v5a3 3 0 01-6 0v-5a3 3 0 013-3z M6.5 11.5a5.5 5.5 0 0011 0 M12 17v3.5 M9 20.5h6" />
  ),
  scheduler: (
    <path d="M5 5.5h14a1 1 0 011 1V19a1 1 0 01-1 1H5a1 1 0 01-1-1V6.5a1 1 0 011-1z M8 3.5v4 M16 3.5v4 M4 10h16 M9 14.2l2 2 3.5-3.8" />
  ),
}

export function AgentIcon({ type, className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {AGENT_ICON_PATHS[type]}
    </svg>
  )
}

const STACK_ICON_PATHS = {
  server: (
    <>
      <rect x="4" y="4.5" width="16" height="6" rx="1.4" />
      <rect x="4" y="13.5" width="16" height="6" rx="1.4" />
      <path d="M7 7.5h.01 M7 16.5h.01" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="2.6" />
      <path d="M5 6v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6 M5 12v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-6" />
    </>
  ),
  sparkle: (
    <path d="M12 3l1.4 4.8L18 9l-4.6 1.4L12 15l-1.4-4.6L6 9l4.6-1.2L12 3z M18.5 15.5l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6z" />
  ),
  code: <path d="M8.5 8l-4 4 4 4 M15.5 8l4 4-4 4 M13.2 5.5l-2.4 13" />,
  shield: <path d="M12 3.5l7 2.6v5.4c0 5-3 8-7 9.5-4-1.5-7-4.5-7-9.5V6.1l7-2.6z M9 12l2 2 4-4.2" />,
  mail: (
    <path d="M4 6.5h16a1 1 0 011 1V17a1 1 0 01-1 1H4a1 1 0 01-1-1V7.5a1 1 0 011-1z M3.4 7.2L12 13.5l8.6-6.3" />
  ),
}

export function StackIcon({ type, className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {STACK_ICON_PATHS[type]}
    </svg>
  )
}

const AGENT_FLOW = [
  { key: 'parser', label: 'JD Parser', tone: 'brand' },
  { key: 'screener', label: 'Resume Screener', tone: 'accent' },
  { key: 'questions', label: 'Question Generator', tone: 'cyan' },
  { key: 'email', label: 'Email Sender', tone: 'success' },
  { key: 'evaluator', label: 'Answer Evaluator', tone: 'brand' },
  { key: 'interviewer', label: 'AI Interviewer', tone: 'accent' },
  { key: 'scheduler', label: 'Scheduler', tone: 'cyan' },
]

const TONE_CLASSES = {
  brand: 'bg-brand-50 text-brand-600',
  accent: 'bg-accent-50 text-accent-600',
  cyan: 'bg-cyan-50 text-cyan-500',
  success: 'bg-success-bg text-success',
}

// Signature element for About Us: the 7 agents as connected stations, with
// an animated gradient line standing in for "current" moving through the
// pipeline — a literal picture of the page's own thesis ("an assembly line
// for recruitment"), not just decoration.
export function PipelineFlow() {
  return (
    <div className="relative">
      <div className="absolute left-0 right-0 top-7 hidden h-1 rounded-full bg-brand-gradient bg-[length:200%_100%] animate-gradient-pan sm:block" />
      <div className="relative grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-7">
        {AGENT_FLOW.map((agent, i) => (
          <div key={agent.key} className="flex flex-col items-center text-center">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-3d ${
                i % 2 === 0 ? 'animate-float' : 'animate-float-slow'
              }`}
              style={{ animationDelay: `${i * 150}ms` }}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONE_CLASSES[agent.tone]}`}>
                <AgentIcon type={agent.key} className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-navy-700 leading-snug">{agent.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// Signature element for Settings: gradient-ring avatar with a floating
// upload badge, same corner-badge motif as BriefcaseBadge/CandidatesBadge.
export function AvatarUploadBadge({ photoUrl }) {
  return (
    <div className="relative h-24 w-24 shrink-0">
      <div className="h-24 w-24 rounded-full bg-brand-gradient p-1 shadow-glow animate-float-slow">
        <div className="h-full w-full overflow-hidden rounded-full bg-white">
          {photoUrl ? (
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-navy-200">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="8.5" r="3.2" />
                <path d="M5 20c1-3.5 3.8-5.3 7-5.3s6 1.8 7 5.3" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>
      </div>
      <div className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent-500 to-accent-600 text-white shadow-accent-glow">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
          <path
            d="M4 16.5V18a2 2 0 002 2h12a2 2 0 002-2v-1.5 M7 9l5-5 5 5 M12 4v12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  )
}

const TAB_ICON_PATHS = {
  profile: (
    <>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5 19c1-4 3.8-6 7-6s6 2 7 6" strokeLinecap="round" />
    </>
  ),
  password: (
    <>
      <rect x="5" y="10.5" width="14" height="9" rx="1.6" />
      <path d="M8 10.5V8a4 4 0 018 0v2.5" />
    </>
  ),
  notifications: (
    <>
      <path d="M12 3.5a5 5 0 00-5 5v2.7c0 .8-.3 1.6-.9 2.2l-.9 1c-.6.6-.2 1.6.6 1.6h12.4c.8 0 1.2-1 .6-1.6l-.9-1a3 3 0 01-.9-2.2V8.5a5 5 0 00-5-5z" />
      <path d="M9.5 18.5a2.5 2.5 0 005 0" strokeLinecap="round" />
    </>
  ),
}

export function TabIcon({ type, className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {TAB_ICON_PATHS[type]}
    </svg>
  )
}
