import { useRef, useState } from 'react'

/**
 * An original flat-illustration scene (people at desks, reviewing candidates)
 * with a mouse-reactive 3D tilt, used on the auth pages. Style direction:
 * soft rounded shapes, warm skin tones, brand-navy/blue/violet palette.
 */
export default function LoginIllustration() {
  const wrapRef = useRef(null)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })

  const handleMouseMove = (e) => {
    const rect = wrapRef.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ x: py * -10, y: px * 14 })
  }
  const handleMouseLeave = () => setTilt({ x: 0, y: 0 })

  return (
    <div
      ref={wrapRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative h-full w-full [perspective:1200px]"
    >
      <div
        className="transition-transform duration-200 ease-out will-change-transform"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        <svg viewBox="0 0 480 420" className="w-full h-auto drop-shadow-2xl">
          {/* desk */}
          <rect x="40" y="300" width="400" height="18" rx="6" fill="#0B1638" opacity="0.25" />
          <rect x="60" y="230" width="360" height="72" rx="14" fill="#FFFFFF" opacity="0.95" />

          {/* laptop */}
          <g transform="translate(150 190)">
            <rect x="0" y="30" width="120" height="8" rx="3" fill="#1743A8" />
            <rect x="10" y="-40" width="100" height="70" rx="8" fill="#0F1E4D" />
            <rect x="18" y="-32" width="84" height="54" rx="4" fill="#2F6FED" />
            <circle cx="60" cy="-5" r="10" fill="#7C5CFC" opacity="0.85" />
            <path d="M50 0l7 7 13-14" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* person 1 - seated, reviewing laptop */}
          <g transform="translate(120 150)">
            <circle cx="0" cy="0" r="26" fill="#F2C29B" />
            <path d="M-26 0a26 26 0 0152 0" fill="#2C1B12" />
            <rect x="-30" y="24" width="60" height="70" rx="20" fill="#2F6FED" />
            <rect x="-30" y="24" width="60" height="20" rx="10" fill="#1E56D6" />
          </g>

          {/* floating candidate card */}
          <g transform="translate(330 90)">
            <rect x="-55" y="-38" width="110" height="76" rx="14" fill="white" />
            <circle cx="-25" cy="-10" r="14" fill="#7C5CFC" opacity="0.85" />
            <rect x="-3" y="-16" width="45" height="7" rx="3.5" fill="#DADFEE" />
            <rect x="-3" y="-2" width="32" height="7" rx="3.5" fill="#DADFEE" />
            <rect x="-40" y="16" width="80" height="14" rx="7" fill="#E6F6EF" />
            <rect x="-32" y="20" width="30" height="6" rx="3" fill="#1C9A6C" />
          </g>

          {/* floating score badge */}
          <g transform="translate(370 210)">
            <circle cx="0" cy="0" r="34" fill="white" />
            <circle cx="0" cy="0" r="34" fill="none" stroke="#22D3EE" strokeWidth="3" strokeDasharray="180" strokeDashoffset="35" strokeLinecap="round" transform="rotate(-90)" />
            <text x="0" y="6" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0F1E4D">92</text>
          </g>

          {/* person 2 - standing, holding folder */}
          <g transform="translate(400 250)">
            <circle cx="0" cy="-46" r="20" fill="#C98A5E" />
            <path d="M-20 -46a20 20 0 0140 0" fill="#150E0A" />
            <rect x="-22" y="-26" width="44" height="58" rx="16" fill="#7C5CFC" />
            <rect x="-34" y="-14" width="22" height="28" rx="4" fill="white" transform="rotate(-8)" />
          </g>

          {/* plant */}
          <g transform="translate(70 260)">
            <rect x="-14" y="0" width="28" height="24" rx="4" fill="#1E56D6" />
            <path d="M0 0c-4-18-20-22-28-20 2 16 14 22 28 20z" fill="#1C9A6C" />
            <path d="M0 0c4-22 22-26 32-24-2 18-16 26-32 24z" fill="#22D3EE" />
          </g>

          {/* small floating sparkle accents */}
          <circle cx="245" cy="60" r="5" fill="#22D3EE" opacity="0.8" />
          <circle cx="280" cy="45" r="3" fill="white" opacity="0.9" />
          <circle cx="45" cy="140" r="4" fill="#7C5CFC" opacity="0.7" />
        </svg>
      </div>
    </div>
  )
}
