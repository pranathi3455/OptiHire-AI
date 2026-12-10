import Modal from './Modal'

const OPTIONS = [
  {
    id: 'while_using',
    title: 'While using this app',
    subtitle: "Ask again next time you come back — nothing is remembered on this device.",
    icon: ClockIcon,
    tone: 'brand',
  },
  {
    id: 'always',
    title: 'Always allow on this device',
    subtitle: 'Skip this screen next time — this browser remembers your choice.',
    icon: ShieldIcon,
    tone: 'success',
  },
  {
    id: 'never',
    title: "Don't use my microphone",
    subtitle: "Type your answers instead — you can still complete the full interview.",
    icon: MicOffIcon,
    tone: 'navy',
  },
]

const TONE_STYLES = {
  brand: 'bg-brand-50 text-brand-600 group-hover:bg-brand-100',
  success: 'bg-success-bg text-success group-hover:bg-success/15',
  navy: 'bg-navy-50 text-navy-400 group-hover:bg-navy-100',
}

export default function MicPermissionModal({ open, onChoose }) {
  return (
    <Modal open={open} onClose={() => onChoose('never')} title="Allow microphone access?" maxWidth="max-w-md">
      <p className="text-sm text-navy-400 leading-relaxed mb-5">
        Agent 6 can listen to spoken answers and transcribe them live. Choose how OptiHire should ask for
        your microphone.
      </p>

      <div className="space-y-2.5">
        {OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChoose(opt.id)}
            className="group flex w-full items-center gap-3.5 rounded-xl border border-navy-50 bg-white px-4 py-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-brand-100 hover:shadow-card"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${TONE_STYLES[opt.tone]}`}>
              <opt.icon />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-navy-700">{opt.title}</span>
              <span className="block mt-0.5 text-xs text-navy-400 leading-snug">{opt.subtitle}</span>
            </span>
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs text-navy-400">
        Your browser will also ask you to confirm — this just decides whether OptiHire remembers your answer.
      </p>
    </Modal>
  )
}

function ClockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.4" />
      <path d="M9 5v4l2.5 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path
        d="M9 2l5.5 2v4.2c0 3.6-2.3 6.4-5.5 7.8-3.2-1.4-5.5-4.2-5.5-7.8V4L9 2z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M6.3 9l1.8 1.8L11.7 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function MicOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="7" y="2" width="4" height="8" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M4.5 8.5a4.5 4.5 0 007.9 3M12.9 9.9a4.5 4.5 0 00.1-1.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M9 13.5v2.3M3 3l12 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
