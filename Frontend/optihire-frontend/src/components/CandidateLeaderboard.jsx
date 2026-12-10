import { Link } from 'react-router-dom'

const MEDALS = ['🥇', '🥈', '🥉']
const MEDAL_STYLES = [
  'border-warn/40 bg-gradient-to-br from-warn-bg to-white',
  'border-navy-100 bg-gradient-to-br from-navy-50 to-white',
  'border-brand-100 bg-gradient-to-br from-brand-50 to-white',
]

/** Picks a real, honest highlight for a candidate — their top matched skill
 * or, if available, Agent 5's top strength — never an invented category. */
function pickHighlight(candidate) {
  if (candidate.evaluation?.strengths?.length) return candidate.evaluation.strengths[0]
  if (candidate.matched_skills?.length) return `Strong on ${candidate.matched_skills[0]}`
  return null
}

export default function CandidateLeaderboard({ candidates, jobId }) {
  const ranked = [...candidates]
    .sort((a, b) => (b.evaluation?.overall_score ?? b.match_score) - (a.evaluation?.overall_score ?? a.match_score))
    .slice(0, 3)

  if (ranked.length === 0) return null

  return (
    <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
      {ranked.map((c, i) => {
        const score = c.evaluation?.overall_score ?? c.match_score
        const highlight = pickHighlight(c)
        return (
          <Link
            key={c._id}
            to={`/jobs/${jobId}/candidates/${c._id}`}
            className={`tilt-card rounded-xl2 border p-4 shadow-card ${MEDAL_STYLES[i]}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl leading-none">{MEDALS[i]}</span>
              <span className="font-display text-xl font-extrabold text-navy-700">{score}%</span>
            </div>
            <p className="mt-2 truncate text-sm font-bold text-navy-700">{c.candidate_name}</p>
            {highlight ? (
              <p className="mt-0.5 truncate text-xs font-semibold text-brand-600">{highlight}</p>
            ) : (
              <p className="mt-0.5 text-xs text-navy-400">{c.score_band}</p>
            )}
          </Link>
        )
      })}
    </div>
  )
}
