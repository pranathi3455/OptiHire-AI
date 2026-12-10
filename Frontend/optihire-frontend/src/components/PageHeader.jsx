export default function PageHeader({ eyebrow, title, subtitle, action, illustration }) {
  return (
    <div className="relative mb-8 overflow-hidden rounded-xl2 bg-hero-gradient px-6 py-8 sm:px-8 sm:py-9 shadow-glow-lg">
      <div className="absolute inset-0 bg-mesh-glow opacity-70" />
      <div className="blob h-40 w-40 bg-accent-500 -top-12 -right-8 animate-float-slow" />
      <div className="blob h-28 w-28 bg-cyan-500 bottom-0 left-1/4 animate-float" />

      <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="max-w-xl">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white/90 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse-soft" />
              {eyebrow}
            </span>
          )}
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-white/70 leading-relaxed">{subtitle}</p>}
          {action && <div className="mt-5">{action}</div>}
        </div>

        {illustration && <div className="hidden sm:block shrink-0 self-center">{illustration}</div>}
      </div>
    </div>
  )
}
