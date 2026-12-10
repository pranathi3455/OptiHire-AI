export default function EmptyState({ icon, title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl2 border border-dashed border-navy-100 bg-white px-6 py-16 text-center">
      {icon && <div className="mb-4 text-brand-400">{icon}</div>}
      <h3 className="font-display text-lg font-bold text-navy-700">{title}</h3>
      {subtitle && <p className="mt-1.5 max-w-sm text-sm text-navy-400">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
