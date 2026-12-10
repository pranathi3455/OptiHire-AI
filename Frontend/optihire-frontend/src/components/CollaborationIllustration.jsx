/** Original flat-illustration scene: a small group collaborating around a
 * shared idea, evoking the reference's "team with lightbulbs" mood without
 * copying it. Same visual language as LoginIllustration (rounded shapes,
 * brand palette, soft shadows). */
export default function CollaborationIllustration() {
  return (
    <svg viewBox="0 0 480 300" className="w-full h-auto">
      {/* ground line */}
      <rect x="20" y="248" width="440" height="6" rx="3" fill="#0B1638" opacity="0.12" />

      {/* central shared idea bulb, larger */}
      <g transform="translate(240 90)">
        <circle cx="0" cy="0" r="34" fill="#FFD86B" />
        <path d="M-10 30h20v10a10 10 0 01-20 0z" fill="#B98A2E" />
        <path d="M-14 -6a14 14 0 1128 0c0 6-4 8-6 14h-16c-2-6-6-8-6-14z" fill="#FFF3D2" opacity="0.9" />
        {[...Array(6)].map((_, i) => {
          const angle = (i / 6) * Math.PI * 2
          const x1 = Math.cos(angle) * 42
          const y1 = Math.sin(angle) * 42
          const x2 = Math.cos(angle) * 52
          const y2 = Math.sin(angle) * 52
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFD86B" strokeWidth="3" strokeLinecap="round" />
        })}
      </g>

      {/* person 1 - left, reaching toward the idea */}
      <g transform="translate(120 190)">
        <circle cx="0" cy="-58" r="20" fill="#F2C29B" />
        <path d="M-20 -58a20 20 0 0140 0" fill="#2C1B12" />
        <path d="M-24 -38c-10 8-14 20-14 42h58c0-22-6-34-16-42a26 26 0 01-28 0z" fill="#2F6FED" />
        <rect x="10" y="-30" width="34" height="9" rx="4.5" fill="#2F6FED" transform="rotate(-18 10 -30)" />
      </g>

      {/* person 2 - center-left, small bulb in hand */}
      <g transform="translate(190 205)">
        <circle cx="0" cy="-62" r="19" fill="#C98A5E" />
        <path d="M-19 -62a19 19 0 0138 0" fill="#150E0A" />
        <path d="M-22 -43c-9 8-13 19-13 40h54c0-21-5-32-14-40a24 24 0 01-27 0z" fill="#7C5CFC" />
        <circle cx="26" cy="-40" r="9" fill="#FFD86B" />
      </g>

      {/* person 3 - center-right */}
      <g transform="translate(295 205)">
        <circle cx="0" cy="-62" r="19" fill="#F2C29B" />
        <path d="M-19 -62a19 19 0 0138 0" fill="#5C4433" />
        <path d="M-22 -43c-9 8-13 19-13 40h54c0-21-5-32-14-40a24 24 0 01-27 0z" fill="#22D3EE" />
        <rect x="-30" y="-34" width="30" height="9" rx="4.5" fill="#22D3EE" transform="rotate(16 -30 -34)" />
      </g>

      {/* person 4 - right, standing taller with small bulb */}
      <g transform="translate(365 188)">
        <circle cx="0" cy="-60" r="20" fill="#C98A5E" />
        <path d="M-20 -60a20 20 0 0140 0" fill="#2C1B12" />
        <path d="M-24 -40c-10 8-14 20-14 42h58c0-22-6-34-16-42a26 26 0 01-28 0z" fill="#1C9A6C" />
        <circle cx="-28" cy="-36" r="8" fill="#FFD86B" />
      </g>

      {/* small plants either side, matching login illustration motif */}
      <g transform="translate(55 235)">
        <rect x="-10" y="0" width="20" height="16" rx="3" fill="#1E56D6" />
        <path d="M0 0c-3-14-16-17-22-15 1 12 11 17 22 15z" fill="#1C9A6C" />
        <path d="M0 0c3-16 17-19 24-17-1 13-12 19-24 17z" fill="#22D3EE" />
      </g>
      <g transform="translate(425 238)">
        <rect x="-9" y="0" width="18" height="14" rx="3" fill="#6440E8" />
        <path d="M0 0c-3-12-14-15-19-13 1 10 9 14 19 13z" fill="#1C9A6C" />
      </g>

      {/* sparkle accents */}
      <circle cx="150" cy="70" r="4" fill="#22D3EE" opacity="0.8" />
      <circle cx="340" cy="60" r="3" fill="#7C5CFC" opacity="0.8" />
      <circle cx="380" cy="110" r="3" fill="white" opacity="0.9" />
    </svg>
  )
}
