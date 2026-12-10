import Logo from './Logo'
import LoginIllustration from './LoginIllustration'
import ParticleField from './ParticleField'

export default function AuthLayout({ eyebrow, title, subtitle, children }) {
  return (
    <div className="min-h-screen flex">
      {/* Illustrated hero panel — hidden on small screens */}
      <div className="relative hidden lg:flex lg:w-[48%] flex-col justify-between overflow-hidden bg-hero-gradient bg-[length:200%_200%] animate-gradient-pan px-10 py-12">
        <div className="absolute inset-0 bg-mesh-glow" />
        <div className="blob h-64 w-64 bg-accent-500 -top-20 -left-10 animate-float-slow" />
        <div className="blob h-48 w-48 bg-cyan-500 bottom-10 right-0 animate-float" />
        <ParticleField />

        <div className="relative">
          <Logo size="lg" variant="light" />
        </div>

        <div className="relative -my-4 flex-1 flex items-center justify-center px-4">
          <div className="pointer-events-none absolute h-72 w-72 rounded-full border border-white/10 animate-spin-slow" />
          <div className="pointer-events-none absolute h-56 w-56 rounded-full border border-dashed border-white/10 [animation-direction:reverse] animate-spin-slow" />
          <div className="w-full max-w-sm">
            <LoginIllustration />
          </div>
        </div>

        <div className="relative max-w-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/90 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-soft" />
            11 agents, one pipeline
          </span>
          <h2 className="mt-4 font-display text-2xl font-extrabold text-white leading-snug">
            From job description to shortlisted candidate — automatically.
          </h2>
          <p className="mt-3 text-sm text-white/70 leading-relaxed">
            OptiHire AI parses, screens, and reaches out to candidates so your team can focus on
            the conversations that matter.
          </p>
        </div>

        <div className="relative flex items-center gap-4 text-xs font-semibold text-white/60">
          <span>Multi-tenant</span>
          <span className="h-1 w-1 rounded-full bg-white/30" />
          <span>AI-powered</span>
          <span className="h-1 w-1 rounded-full bg-white/30" />
          <span>Secure by design</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center bg-surface px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo size="lg" />
          </div>
          <div className="rounded-xl2 bg-white p-8 shadow-card">
            {eyebrow && (
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-brand-500">{eyebrow}</p>
            )}
            <h1 className="font-display text-2xl font-bold text-navy-700">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-navy-400">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
