const BAND_STYLES = {
  'Exceptional match': 'bg-success-bg text-success-text',
  'Strong match': 'bg-success-bg text-success-text',
  'Moderate match': 'bg-warn-bg text-warn-text',
  'Weak match': 'bg-danger-bg text-danger-text',
  'Not a match': 'bg-danger-bg text-danger-text',
}

const BAR_STYLES = {
  'Exceptional match': 'bg-success',
  'Strong match': 'bg-success',
  'Moderate match': 'bg-warn',
  'Weak match': 'bg-danger',
  'Not a match': 'bg-danger',
}

export function ScoreBadge({ score, band }) {
  const badgeClass = BAND_STYLES[band] || 'bg-navy-50 text-navy-400'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
      {score}
      <span className="font-medium opacity-80">{band}</span>
    </span>
  )
}

export function ScoreBar({ score, band }) {
  const barClass = BAR_STYLES[band] || 'bg-navy-400'
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="h-2 flex-1 rounded-full bg-navy-50 overflow-hidden">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.max(score, 3)}%` }} />
      </div>
      <span className="text-sm font-semibold text-navy-700 w-9 text-right">{score}</span>
    </div>
  )
}
