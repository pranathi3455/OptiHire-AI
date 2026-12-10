const STEPS = [
  { key: 'screened', label: 'Resume screened' },
  { key: 'questions_generated', label: 'Interview questions ready' },
  { key: 'evaluated', label: 'Interview evaluated' },
  { key: 'decided', label: 'Next step decided' },
]

function computeStepStates(candidate) {
  const hasQuestions = Boolean(candidate.interview_questions)
  const hasEvaluation = Boolean(candidate.evaluation)
  const hasDecision = Boolean(candidate.scheduling)

  return {
    screened: true, // a candidate document only exists once Agent 2 has run
    questions_generated: hasQuestions,
    evaluated: hasEvaluation,
    decided: hasDecision,
  }
}

export default function ProgressTracker({ candidate }) {
  const states = computeStepStates(candidate)
  const finalOutcome = candidate.scheduling?.next_step

  return (
    <div className="rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
      <h2 className="font-display text-lg font-bold text-navy-700">Progress</h2>
      <div className="mt-4 space-y-0">
        {STEPS.map((step, i) => {
          const done = states[step.key]
          const isLast = i === STEPS.length - 1
          return (
            <div key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    done ? 'bg-success text-white' : 'bg-navy-50 text-navy-400'
                  }`}
                >
                  {done ? '✓' : i + 1}
                </span>
                {!isLast && <span className={`w-0.5 flex-1 min-h-[18px] ${done ? 'bg-success/40' : 'bg-navy-50'}`} />}
              </div>
              <div className="pb-4">
                <p className={`text-sm font-semibold ${done ? 'text-navy-700' : 'text-navy-400'}`}>{step.label}</p>
                {step.key === 'decided' && done && finalOutcome && (
                  <span
                    className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                      finalOutcome === 'Reject' ? 'bg-danger-bg text-danger-text' : 'bg-success-bg text-success-text'
                    }`}
                  >
                    {finalOutcome}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
