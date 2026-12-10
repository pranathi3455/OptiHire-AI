const PALETTE = [
  ['#2F6FED', '#7C5CFC'],
  ['#7C5CFC', '#22D3EE'],
  ['#1C9A6C', '#22D3EE'],
  ['#D97F1E', '#7C5CFC'],
]

function pickGradient(seed) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  return PALETTE[Math.abs(hash) % PALETTE.length]
}

function initialsFrom(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase()
}

/** A generated initials avatar — deliberately not a stock photo of a person
 * who doesn't exist. If a real uploaded logoUrl is provided, that's shown
 * instead. */
export default function Avatar({ name, logoUrl, size = 56, className = '' }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={name || 'Logo'}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shadow-3d ${className}`}
      />
    )
  }

  const [from, to] = pickGradient(name || 'OptiHire')
  return (
    <div
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${from}, ${to})`, fontSize: size * 0.36 }}
      className={`flex items-center justify-center rounded-full font-display font-extrabold text-white shadow-3d ${className}`}
    >
      {initialsFrom(name)}
    </div>
  )
}
