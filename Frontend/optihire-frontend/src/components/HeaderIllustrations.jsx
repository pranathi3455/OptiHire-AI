export function SparkleBadge() {
  return (
    <div className="relative h-28 w-28">
      <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/95 shadow-3d rotate-[5deg] animate-float-slow">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2l2.4 7.2L21.6 12l-7.2 2.4L12 21.6 9.6 14.4 2.4 12l7.2-2.4L12 2z"
            fill="#7C5CFC"
          />
        </svg>
      </div>
      <div className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-3d rotate-[-6deg] animate-float">
        <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
          <path d="M7.5 1.5v12M1.5 7.5h12" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  )
}

export function BriefcaseBadge() {
  return (
    <div className="relative h-28 w-28">
      <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/95 shadow-3d rotate-[-4deg] animate-float-slow">
        <svg width="46" height="46" viewBox="0 0 32 32" fill="none">
          <rect x="5" y="10" width="22" height="15" rx="2.5" stroke="#2F6FED" strokeWidth="2" />
          <path d="M11 10V8a2 2 0 012-2h6a2 2 0 012 2v2" stroke="#2F6FED" strokeWidth="2" />
          <path d="M5 16h22" stroke="#2F6FED" strokeWidth="2" />
        </svg>
      </div>
      <div className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-accent-600 text-white shadow-accent-glow rotate-[8deg] animate-float">
        <svg width="18" height="18" viewBox="0 0 14 14" fill="none">
          <path d="M7 1.5V12.5M1.5 7H12.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  )
}

export function CandidatesBadge() {
  return (
    <div className="relative h-28 w-28">
      <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/95 shadow-3d rotate-[4deg] animate-float-slow">
        <svg width="44" height="44" viewBox="0 0 15 15" fill="none">
          <circle cx="5.5" cy="4.5" r="2" stroke="#2F6FED" strokeWidth="1.1" />
          <path d="M1.5 12c.5-2.5 2-3.5 4-3.5s3.5 1 4 3.5" stroke="#2F6FED" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="10.8" cy="4.9" r="1.6" stroke="#2F6FED" strokeWidth="1" />
          <path d="M9.7 8.8c1.6-.2 2.7.6 3.1 2.5" stroke="#2F6FED" strokeWidth="1" strokeLinecap="round" />
        </svg>
      </div>
      <div className="absolute -bottom-2 -left-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-success to-emerald-600 text-white shadow-3d rotate-[-8deg] animate-float">
        <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
          <circle cx="7.5" cy="7.5" r="6" stroke="white" strokeWidth="1.3" />
          <path d="M4.8 7.6l1.8 1.8 3.6-4" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  )
}
