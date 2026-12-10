import { useEffect, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { getAnalyticsSummary } from '../api/analytics'
import { extractErrorMessage } from '../api/client'
import { Alert } from '../components/FormControls'
import PageHeader from '../components/PageHeader'

const FUNNEL_COLOR = '#6366f1' // brand indigo, matches the app's brand-gradient family
const PIE_COLORS = { Accepted: '#22c55e', Declined: '#ef4444', Pending: '#f59e0b' }

function MetricCard({ label, value, sublabel }) {
  return (
    <div className="rounded-xl2 border border-navy-50 bg-white p-5 shadow-card">
      <p className="text-xs font-bold uppercase tracking-wide text-navy-400">{label}</p>
      <p className="mt-2 font-display text-3xl font-extrabold text-navy-700">{value}</p>
      {sublabel && <p className="mt-1 text-xs text-navy-400">{sublabel}</p>}
    </div>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-navy-50 bg-white px-3 py-2 shadow-card">
      <p className="text-xs font-bold text-navy-700">{label}</p>
      <p className="text-xs text-navy-400">{payload[0].value} candidates</p>
    </div>
  )
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getAnalyticsSummary()
      .then(setData)
      .catch((err) => setError(extractErrorMessage(err, 'Could not load analytics.')))
  }, [])

  return (
    <div>
      <PageHeader
        eyebrow="Real numbers, computed live"
        title="Recruiter Analytics"
        subtitle="Every figure here is pulled directly from your actual pipeline data — nothing estimated or invented."
      />

      {error && <Alert>{error}</Alert>}

      {!data && !error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(7)].map((_, i) => (
            <div key={i} className="h-28 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />
          ))}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard label="Open Positions" value={data.open_positions} />
            <MetricCard label="Applications Today" value={data.applications_today} />
            <MetricCard label="Shortlisted" value={data.shortlisted} />
            <MetricCard label="Interviewed" value={data.interviewed} />
            <MetricCard label="Offers Sent" value={data.offers_sent} />
            <MetricCard
              label="Average Hiring Time"
              value={data.average_hiring_time_days != null ? `${data.average_hiring_time_days}d` : '—'}
              sublabel={data.average_hiring_time_days == null ? 'No accepted offers yet' : 'Application to accepted offer'}
            />
            <MetricCard
              label="Acceptance Rate"
              value={data.acceptance_rate != null ? `${data.acceptance_rate}%` : '—'}
              sublabel={
                data.acceptance_rate == null
                  ? 'No offer responses recorded yet'
                  : `${data.offers_accepted} accepted / ${data.offers_declined} declined`
              }
            />
          </div>

          <div className="mt-6 rounded-xl2 border border-brand-100 bg-brand-50 p-5 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{data.trend.metric}</p>
            <p className="mt-2 text-lg font-semibold text-navy-700">{data.trend.message}</p>
            {data.trend.this_month_percent != null && (
              <p className="mt-1.5 text-xs text-navy-400">
                This month: {data.trend.this_month_percent}%
                {data.trend.last_month_percent != null && ` · Last month: ${data.trend.last_month_percent}%`}
              </p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl2 border border-navy-50 bg-white p-5 shadow-card">
              <h2 className="font-display text-sm font-bold text-navy-700">Hiring funnel</h2>
              <p className="mb-4 text-xs text-navy-400">Where candidates are right now, stage by stage</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.funnel} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#8b93a7' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#8b93a7' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f5f6fb' }} />
                    <Bar dataKey="value" fill={FUNNEL_COLOR} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl2 border border-navy-50 bg-white p-5 shadow-card">
              <h2 className="font-display text-sm font-bold text-navy-700">Offer outcomes</h2>
              <p className="mb-4 text-xs text-navy-400">Accepted vs. declined vs. awaiting response</p>
              <div className="h-72">
                {data.offers_sent > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.offer_breakdown.filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={2}
                      >
                        {data.offer_breakdown
                          .filter((d) => d.value > 0)
                          .map((entry) => (
                            <Cell key={entry.name} fill={PIE_COLORS[entry.name]} />
                          ))}
                      </Pie>
                      <Legend
                        verticalAlign="bottom"
                        height={28}
                        iconType="circle"
                        formatter={(value) => <span className="text-xs text-navy-700">{value}</span>}
                      />
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-xs text-navy-400 px-4">
                    No offers sent yet — this fills in once you send your first offer.
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}