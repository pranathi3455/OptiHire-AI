import { useState, useRef, useEffect } from 'react'
import { askCopilot } from '../api/copilot'

const SAMPLE_QUESTIONS = [
  'Show me the top 5 candidates',
  'Who is best suited for my open roles?',
  'Generate today\'s hiring summary',
]

export default function HiringCopilotWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([]) // { role: 'user' | 'model', text: string }
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  const sendMessage = async (text) => {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    const userMessage = { role: 'user', text: trimmed }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)

    // Convert our simple {role, text} messages into the {role, parts:[text]}
    // shape the backend expects for multi-turn Gemini history.
    const conversationHistory = messages.map((m) => ({
      role: m.role,
      parts: [m.text],
    }))

    const { answer, error } = await askCopilot(trimmed, { conversationHistory })

    setMessages([
      ...nextMessages,
      { role: 'model', text: error ? error : answer, isError: Boolean(error) },
    ])
    setLoading(false)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <>
      {/* Floating launcher button */}
      <button
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close Hiring Copilot' : 'Open Hiring Copilot'}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-gradient text-white shadow-glow transition-transform hover:scale-105 active:scale-95"
      >
        {open ? <CloseIcon /> : <ChatIcon />}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[520px] w-[380px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-navy-50 bg-white shadow-3d">
          {/* Header */}
          <div className="flex items-center gap-2.5 bg-brand-gradient px-4 py-3.5 text-white">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <SparkIcon />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">Hiring Copilot</p>
              <p className="truncate text-[11px] text-white/80">Ask about your jobs & candidates</p>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-navy-400">
                  Ask me things like:
                </p>
                <div className="space-y-2">
                  {SAMPLE_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      className="block w-full rounded-lg border border-navy-50 bg-navy-50/50 px-3 py-2 text-left text-xs font-medium text-navy-700 transition-colors hover:bg-navy-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-brand-gradient text-white'
                      : m.isError
                      ? 'bg-danger/10 text-danger'
                      : 'bg-navy-50 text-navy-700'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-2xl bg-navy-50 px-4 py-3">
                  <Dot />
                  <Dot delay="150ms" />
                  <Dot delay="300ms" />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-navy-50 px-3 py-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the copilot..."
              className="min-w-0 flex-1 rounded-lg border border-navy-50 px-3 py-2 text-sm text-navy-700 outline-none focus:border-navy-200"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-gradient text-white transition-opacity disabled:opacity-40"
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </form>
        </div>
      )}
    </>
  )
}

function Dot({ delay = '0ms' }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy-400"
      style={{ animationDelay: delay }}
    />
  )
}

function ChatIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path
        d="M3 11a8 8 0 1114.2 5L18 19l-3.2-1.1A8 8 0 013 11z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 17 17" fill="none">
      <path
        d="M8.5 1.5l1.4 4.1 4.1 1.4-4.1 1.4-1.4 4.1-1.4-4.1-4.1-1.4 4.1-1.4L8.5 1.5z"
        fill="currentColor"
      />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <path d="M1.5 7.5l11-6-4 12-2.2-5-4.8-1z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  )
}
