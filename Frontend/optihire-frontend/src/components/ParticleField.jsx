const PARTICLES = [
  { left: '8%', size: 4, delay: '0s', duration: '7s', drift: '10px', color: 'bg-cyan-400', glow: '#22D3EE' },
  { left: '20%', size: 3, delay: '1.2s', duration: '8s', drift: '-14px', color: 'bg-white', glow: '#FFFFFF' },
  { left: '35%', size: 5, delay: '2.4s', duration: '6.5s', drift: '18px', color: 'bg-accent-400', glow: '#9683FD' },
  { left: '52%', size: 3, delay: '0.6s', duration: '9s', drift: '-8px', color: 'bg-cyan-300', glow: '#67E4F5' },
  { left: '68%', size: 4, delay: '3s', duration: '7.5s', drift: '12px', color: 'bg-white', glow: '#FFFFFF' },
  { left: '80%', size: 3, delay: '1.8s', duration: '8.5s', drift: '-16px', color: 'bg-accent-400', glow: '#9683FD' },
  { left: '92%', size: 4, delay: '2.6s', duration: '6.8s', drift: '6px', color: 'bg-cyan-400', glow: '#22D3EE' },
]

/** Small glowing dots that drift upward and fade, looping endlessly, for
 * ambient "alive" motion behind the login illustration. Purely decorative,
 * ignored by screen readers. */
export default function ParticleField({ className = '' }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className={`absolute bottom-0 rounded-full ${p.color} animate-drift`}
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            animationDelay: p.delay,
            animationDuration: p.duration,
            '--drift-x': p.drift,
            boxShadow: `0 0 8px 1px ${p.glow}`,
          }}
        />
      ))}
    </div>
  )
}
