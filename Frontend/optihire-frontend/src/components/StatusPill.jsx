const STYLES = {
  active: 'bg-success-bg text-success-text',
  closed: 'bg-navy-50 text-navy-400',
  screened: 'bg-brand-50 text-brand-700',
  questions_generated: 'bg-warn-bg text-warn-text',
  invited: 'bg-success-bg text-success-text',
  evaluated: 'bg-violet-100 text-violet-600',
  scheduled: 'bg-success-bg text-success-text',
  rejected: 'bg-danger-bg text-danger-text',
}

const LABELS = {
  active: 'Active',
  closed: 'Closed',
  screened: 'Screened',
  questions_generated: 'Questions ready',
  invited: 'Invited',
  evaluated: 'Evaluated',
  scheduled: 'Scheduled',
  rejected: 'Rejected',
}

export default function StatusPill({ status }) {
  const style = STYLES[status] || 'bg-navy-50 text-navy-400'
  const label = LABELS[status] || status
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>
      {label}
    </span>
  )
}
