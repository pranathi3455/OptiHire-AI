import { NavLink, useNavigate } from 'react-router-dom'
import Logo from './Logo'
import Avatar from './Avatar'
import HiringCopilotWidget from './HiringCopilotWidget'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: GridIcon },
  { to: '/jobs', label: 'Jobs', icon: BriefcaseIcon },
  { to: '/candidates', label: 'Candidates', icon: UsersIcon },
  { to: '/agents', label: 'Agents', icon: SparkIcon },
  { to: '/pipeline', label: 'Pipeline', icon: PulseIcon },
  { to: '/compare', label: 'Compare', icon: CompareIcon },
  { to: '/analytics', label: 'Analytics', icon: AnalyticsIcon },
  { to: '/recommendations', label: 'Recommendations', icon: BulbIcon },
  { to: '/question-library', label: 'Question Library', icon: BookIcon },
]


export default function AppShell({ children }) {
  const { company, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="h-screen flex overflow-hidden">
      <aside className="hidden md:flex w-60 shrink-0 flex-col overflow-y-auto border-r border-navy-50 bg-white">
        <div className="px-5 py-5">
          <Logo />
        </div>
        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-brand-gradient text-white shadow-glow'
                    : 'text-navy-400 hover:bg-navy-50 hover:text-navy-700'
                }`
              }
            >
              <item.icon />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-navy-50 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <Avatar name={company?.company_name} logoUrl={company?.company_logo_url} size={36} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy-700">{company?.company_name}</p>
              <p className="truncate text-xs text-navy-400">{company?.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-navy-400">
            <NavLink to="/settings" className="hover:text-navy-700 transition-colors">
              Settings
            </NavLink>
            <NavLink to="/about" className="hover:text-navy-700 transition-colors">
              About
            </NavLink>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-navy-400 hover:text-danger transition-colors"
          >
            <LogoutIcon />
            Log out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between border-b border-navy-50 bg-white px-4 py-3">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <NavLink to="/dashboard" className="text-xs font-semibold text-navy-400">
            Dashboard
          </NavLink>
          <NavLink to="/jobs" className="text-xs font-semibold text-navy-400">
            Jobs
          </NavLink>
          <NavLink to="/candidates" className="text-xs font-semibold text-navy-400">
            Candidates
          </NavLink>
          <NavLink to="/agents" className="text-xs font-semibold text-navy-400">
            Agents
          </NavLink>
          <NavLink to="/pipeline" className="text-xs font-semibold text-navy-400">
            Pipeline
          </NavLink>
          <button onClick={handleLogout} className="text-xs font-semibold text-danger">
            Log out
          </button>
        </div>
      </div>

      <main className="flex-1 min-w-0 h-screen overflow-y-auto pt-14 md:pt-0">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">{children}</div>
      </main>

      <HiringCopilotWidget />
    </div>
  )
}

function GridIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <rect x="1.5" y="1.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.5" y="1.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="1.5" y="9.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.5" y="9.5" width="6" height="6" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

function BriefcaseIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <rect x="2.5" y="6" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6 6V4.8a1.3 1.3 0 011.3-1.3h2.4A1.3 1.3 0 0111 4.8V6" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.5 9.5h12" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <circle cx="6.2" cy="5.2" r="2.2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.7 13.5c.55-2.8 2.2-3.9 4.5-3.9s3.95 1.1 4.5 3.9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="12.1" cy="5.6" r="1.7" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10.8 9.9c1.8-.2 3 .7 3.5 2.9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <path
        d="M8.5 1.5l1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4L8.5 1.5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PulseIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <path
        d="M1.5 9h3l1.7-5 3 8 1.7-5h4.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <path d="M2.5 3.5c1.5-.8 3.5-.8 5 0v10c-1.5-.8-3.5-.8-5 0v-10z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M14.5 3.5c-1.5-.8-3.5-.8-5 0v10c1.5-.8 3.5-.8 5 0v-10z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  )
}

function BulbIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <path
        d="M8.5 2a4.5 4.5 0 00-2.6 8.2c.4.3.6.7.6 1.2v.6h4v-.6c0-.5.2-.9.6-1.2A4.5 4.5 0 008.5 2z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M6.8 14.5h3.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function AnalyticsIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <path d="M2 14V2M2 14h13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M4.5 11.5v-3M8 11.5V6M11.5 11.5V8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function CompareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none">
      <rect x="1.5" y="3" width="6" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.5" y="3" width="6" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path
        d="M5 1.5H2.5a1 1 0 00-1 1v8a1 1 0 001 1H5M8.5 9l3-2.5-3-2.5M11.3 6.5H4.8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
