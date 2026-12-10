export function Field({ label, children, hint }) {
  return (
    <label className="block mb-4">
      <span className="mb-1.5 block text-sm font-semibold text-navy-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-navy-400">{hint}</span>}
    </label>
  )
}

export function Input(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-navy-100 bg-white px-3.5 py-2.5 text-sm text-navy-800 placeholder:text-navy-400/70 outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100 ${props.className || ''}`}
    />
  )
}

export function Textarea(props) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-lg border border-navy-100 bg-white px-3.5 py-2.5 text-sm text-navy-800 placeholder:text-navy-400/70 outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-100 ${props.className || ''}`}
    />
  )
}

export function Button({ variant = 'primary', className = '', children, ...props }) {
  const variants = {
    primary:
      'bg-brand-gradient text-white shadow-glow hover:shadow-glow-lg hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none disabled:translate-y-0',
    secondary: 'bg-navy-50 text-navy-700 hover:bg-navy-100 disabled:opacity-50',
    outline: 'border border-navy-100 text-navy-700 hover:bg-navy-50 disabled:opacity-50',
    ghost: 'text-navy-400 hover:text-navy-700 hover:bg-navy-50 disabled:opacity-50',
    danger: 'bg-danger text-white hover:opacity-90 disabled:opacity-50',
  }
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Alert({ tone = 'danger', children }) {
  const tones = {
    danger: 'bg-danger-bg text-danger-text',
    warn: 'bg-warn-bg text-warn-text',
    success: 'bg-success-bg text-success-text',
  }
  return (
    <div className={`mb-4 rounded-lg px-3.5 py-2.5 text-sm font-medium ${tones[tone]}`}>{children}</div>
  )
}
