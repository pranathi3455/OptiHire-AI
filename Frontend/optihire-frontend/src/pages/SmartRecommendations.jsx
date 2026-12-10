import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRecommendations } from '../api/recommendations'
import { extractErrorMessage } from '../api/client'
import { Alert } from '../components/FormControls'
import PageHeader from '../components/PageHeader'

const SEVERITY_STYLES = {
  high: 'border-danger/30 bg-danger-bg',
  medium: 'border-warn/30 bg-warn-bg',
  low: 'border-brand-100 bg-brand-50',
}
const SEVERITY_LABELS = { high: 'High priority', medium: 'Worth a look', low: 'FYI' }

const TYPE_ICONS = {
  few_qualified_candidates: '🎯',
  stale_candidates: '⏳',
  low_conversion: '📉',
  salary_budget: '💰',
  source_performance: '📊',
}

export default function SmartRecommendations() {
  const [recs, setRecs] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getRecommendations()
      .then((data) => setRecs(data.recommendations))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load recommendations.')))
  }, [])

  return (
    <div>
      <PageHeader
        eyebrow="Computed from your real pipeline"
        title="Smart Hiring Recommendations"
        subtitle="Every suggestion below is based on your actual jobs and candidates — nothing here is guessed or based on outside market data."
      />

      {error && <Alert>{error}</Alert>}

      {!recs && !error && (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />
          ))}
        </div>
      )}

      {recs?.length === 0 && (
        <div className="rounded-xl2 border border-navy-50 bg-white p-8 text-center shadow-card">
          <p className="font-display text-lg font-bold text-navy-700">Nothing to flag right now</p>
          <p className="mt-2 text-sm text-navy-400">
            Either everything looks healthy, or there isn't enough data yet (e.g. new salary ranges and
            candidate sources need time to accumulate before insights like referral performance become
            meaningful).
          </p>
        </div>
      )}

      {recs?.length > 0 && (
        <div className="space-y-3">
          {recs.map((rec, i) => (
            <div key={i} className={`rounded-xl2 border p-4 shadow-card ${SEVERITY_STYLES[rec.severity]}`}>
              <div className="flex items-start gap-3">
                <span className="text-xl leading-none">{TYPE_ICONS[rec.type] || '💡'}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-navy-400">
                    {SEVERITY_LABELS[rec.severity]}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-navy-700">{rec.message}</p>
                  {rec.job_id && (
                    <Link
                      to={`/jobs/${rec.job_id}`}
                      className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      View job →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}