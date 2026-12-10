import { useEffect, useMemo, useState } from 'react'
import { listJobs } from '../api/jobs'
import { listCandidates, compareCandidates } from '../api/candidates'
import { extractErrorMessage } from '../api/client'
import { Button, Alert } from '../components/FormControls'
import PageHeader from '../components/PageHeader'

const CLARITY_LABELS = { 1: 'Very weak', 2: 'Weak', 3: 'Fair', 4: 'Good', 5: 'Excellent' }

function clarityLabel(value) {
  if (value == null) return '—'
  return `${CLARITY_LABELS[value] || value} (${value}/5)`
}

function percentOrDash(value) {
  return value == null ? '—' : `${value}%`
}

function yearsOrDash(value) {
  return value == null ? '— (re-screen to get this)' : `${value} yrs`
}

export default function CandidateComparison() {
  const [jobs, setJobs] = useState(null)
  const [allCandidates, setAllCandidates] = useState(null)
  const [error, setError] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [comparison, setComparison] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [compareError, setCompareError] = useState('')

  useEffect(() => {
    Promise.all([listJobs(), listCandidates()])
      .then(([jobsData, candidatesData]) => {
        setJobs(jobsData.jobs)
        setAllCandidates(candidatesData.candidates)
      })
      .catch((err) => setError(extractErrorMessage(err, 'Could not load candidates.')))
  }, [])

  const jobTitleById = useMemo(() => {
    const map = {}
    ;(jobs || []).forEach((j) => {
      map[j._id] = j.title
    })
    return map
  }, [jobs])

  const toggleSelected = (candidateId) => {
    setSelectedIds((prev) =>
      prev.includes(candidateId) ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]
    )
    setComparison(null)
    setCompareError('')
  }

  const handleCompare = async () => {
    if (selectedIds.length < 2) return
    setComparing(true)
    setCompareError('')
    try {
      const data = await compareCandidates(selectedIds)
      setComparison(data.candidates)
    } catch (err) {
      setCompareError(extractErrorMessage(err, 'Could not compare these candidates.'))
    } finally {
      setComparing(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Side by side, across every job"
        title="Candidate Comparison"
        subtitle="Pick any candidates from any job to compare their real screening and interview data side by side."
      />

      {error && <Alert>{error}</Alert>}

      {allCandidates === null && !error && (
        <div className="space-y-2.5">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-white border border-navy-50 animate-pulse-soft" />
          ))}
        </div>
      )}

      {allCandidates?.length > 0 && (
        <div className="rounded-xl2 border border-navy-50 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-sm font-bold text-navy-700">
              Select candidates ({selectedIds.length} selected)
            </h2>
            <Button onClick={handleCompare} disabled={selectedIds.length < 2 || comparing}>
              {comparing ? 'Comparing…' : `Compare ${selectedIds.length || ''}`}
            </Button>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-1.5">
            {allCandidates.map((c) => (
              <label
                key={c._id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-navy-50 px-3 py-2 hover:bg-navy-50/50"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(c._id)}
                  onChange={() => toggleSelected(c._id)}
                  className="h-4 w-4 accent-brand-600"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-navy-700">{c.candidate_name}</p>
                  <p className="truncate text-xs text-navy-400">
                    {jobTitleById[c.job_id] || 'Unknown job'} · Match {c.match_score}%
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {compareError && <div className="mt-4"><Alert>{compareError}</Alert></div>}

      {comparison && (
        <div className="mt-6 overflow-x-auto rounded-xl2 border border-navy-50 bg-white shadow-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-navy-50">
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-navy-400">Feature</th>
                {comparison.map((c) => (
                  <th key={c.candidate_id} className="px-4 py-3">
                    <p className="font-display text-sm font-bold text-navy-700">{c.candidate_name}</p>
                    <p className="text-xs font-normal text-navy-400">{c.job_title || 'Unknown job'}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-50">
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Skills Match</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 font-bold text-navy-700">
                    {percentOrDash(c.skills_match_percent)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Experience</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 text-navy-700">
                    {yearsOrDash(c.experience_years)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Communication</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 text-navy-700">
                    {clarityLabel(c.communication_clarity)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Technical Clarity</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 text-navy-700">
                    {clarityLabel(c.technical_clarity)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Coding %</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 text-navy-700">
                    {c.coding_score == null ? '— (no coding questions asked)' : `${c.coding_score}%`}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">Interview Score</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3 text-navy-700">
                    {percentOrDash(c.interview_overall_score)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-navy-400">AI Recommendation</td>
                {comparison.map((c) => (
                  <td key={c.candidate_id} className="px-4 py-3">
                    <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                      {c.ai_recommendation || '—'}
                    </span>
                    <p className="mt-1 text-[11px] text-navy-400">
                      {c.recommendation_source === 'interview' ? 'Based on interview' : 'Based on resume screening only'}
                    </p>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
