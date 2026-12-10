import { useEffect, useState } from 'react'

/**
 * A loading indicator themed around the agent pipeline, since every AI call
 * in this product (parsing, screening, question generation, email sending)
 * is a real Gemini round-trip that takes a few seconds.
 */
export default function AgentLoader({ messages = ['Working…'], size = 'md' }) {
  const [i, setI] = useState(0)

  useEffect(() => {
    if (messages.length < 2) return
    const id = setInterval(() => setI((n) => (n + 1) % messages.length), 1800)
    return () => clearInterval(id)
  }, [messages.length])

  const dims = size === 'sm' ? 'h-4 w-4 border-2' : 'h-8 w-8 border-[3px]'

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
      <span
        className={`inline-block ${dims} animate-spin rounded-full border-brand-200 border-t-brand-500`}
      />
      <p className="text-sm text-navy-400 animate-pulse-soft">{messages[i]}</p>
    </div>
  )
}
