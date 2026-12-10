export default function Logo({ size = 'md', variant = 'default', className = '' }) {
  const sizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  }
  const iconSizes = {
    sm: 'h-6',
    md: 'h-7',
    lg: 'h-9',
  }
  const wordColors =
    variant === 'light'
      ? { opti: 'text-white', hire: 'text-cyan-300' }
      : { opti: 'text-navy-700', hire: 'text-brand-500' }

  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight ${sizes[size]} ${className}`}>
      <img src="/logo-icon.png" alt="" className={`${iconSizes[size]} w-auto`} />
      <span>
        <span className={wordColors.opti}>Opti</span>
        <span className={wordColors.hire}>Hire</span>
      </span>
    </span>
  )
}
