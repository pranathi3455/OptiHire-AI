import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  getCandidate, generateQuestions, sendShortlistEmail, scheduleCandidate, sendOffer, respondToOffer,
  proposeInterviewSlots, confirmInterviewSlot, sendInterviewReminder, rescheduleInterview,
  addNote, deleteNote, rateCandidate, assignInterviewer, runRiskCheck, getCareerFit,
} from '../api/candidates'
import { extractErrorMessage } from '../api/client'
import { Button, Alert, Textarea } from '../components/FormControls'
import { ScoreBadge } from '../components/ScoreBadge'
import StatusPill from '../components/StatusPill'
import AgentLoader from '../components/AgentLoader'
import ProgressTracker from '../components/ProgressTracker'
import InterviewInviteModal from '../components/InterviewInviteModal'

export default function CandidateDetail() {
  const { jobId, candidateId } = useParams()
  const [candidate, setCandidate] = useState(null)
  const [error, setError] = useState('')

  const [questionsLoading, setQuestionsLoading] = useState(false)
  const [questionsError, setQuestionsError] = useState('')

  const [emailLoading, setEmailLoading] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [emailPreview, setEmailPreview] = useState(null)

  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState('')
  const [scheduleResult, setScheduleResult] = useState(null)
  const [inviteModalOpen, setInviteModalOpen] = useState(false)

  const [offerLoading, setOfferLoading] = useState(false)
  const [offerError, setOfferError] = useState('')
  const [respondLoading, setRespondLoading] = useState(false)

  const [slotInputs, setSlotInputs] = useState([{ date: '', time: '', duration: '30' }])
  const [planLoading, setPlanLoading] = useState(false)
  const [planError, setPlanError] = useState('')

  const [noteText, setNoteText] = useState('')
  const [noteMentions, setNoteMentions] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [noteError, setNoteError] = useState('')
  const [ratingLoading, setRatingLoading] = useState(false)
  const [interviewerInput, setInterviewerInput] = useState('')
  const [interviewerLoading, setInterviewerLoading] = useState(false)
  const [riskLoading, setRiskLoading] = useState(false)
  const [riskError, setRiskError] = useState('')

  const [careerFit, setCareerFit] = useState(null)
  const [careerFitLoading, setCareerFitLoading] = useState(false)
  const [careerFitError, setCareerFitError] = useState('')
  const load = () => {
    setError('')
    getCandidate(candidateId)
      .then(setCandidate)
      .catch((err) => setError(extractErrorMessage(err, 'Could not load this candidate.')))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateId])

  useEffect(() => {
    setInterviewerInput(candidate?.assigned_interviewer || '')
  }, [candidate?.assigned_interviewer])

  const handleGenerateQuestions = async () => {
    setQuestionsError('')
    setQuestionsLoading(true)
    try {
      const data = await generateQuestions(candidateId)
      setCandidate((c) => ({ ...c, interview_questions: data.interview_questions, status: 'questions_generated' }))
    } catch (err) {
      setQuestionsError(extractErrorMessage(err, 'Could not generate interview questions.'))
    } finally {
      setQuestionsLoading(false)
    }
  }

  const handleSendEmail = async () => {
    setEmailError('')
    setEmailLoading(true)
    try {
      const data = await sendShortlistEmail(candidateId)
      setEmailPreview(data.email)
      setCandidate((c) => ({ ...c, email_sent: true, status: 'invited' }))
    } catch (err) {
      const status = err?.response?.status
      if (status === 409) {
        setCandidate((c) => ({ ...c, email_sent: true }))
        setEmailError('An email has already been sent to this candidate.')
      } else {
        setEmailError(extractErrorMessage(err, 'Could not send the shortlist email.'))
      }
    } finally {
      setEmailLoading(false)
    }
  }

  const handleSchedule = async () => {
    setScheduleError('')
    setScheduleLoading(true)
    try {
      const data = await scheduleCandidate(candidateId)
      setScheduleResult(data)
      setCandidate((c) => ({
        ...c,
        scheduling: { next_step: data.next_step, reasoning: data.reasoning },
        status: data.next_step === 'Reject' ? 'rejected' : 'scheduled',
      }))
    } catch (err) {
      setScheduleError(extractErrorMessage(err, 'Could not decide the next step. Please try again.'))
    } finally {
      setScheduleLoading(false)
    }
  }

  const handleSendOffer = async () => {
    setOfferError('')
    setOfferLoading(true)
    try {
      const data = await sendOffer(candidateId)
      setCandidate((c) => ({ ...c, offer: data.offer, status: 'offer_sent' }))
    } catch (err) {
      setOfferError(extractErrorMessage(err, 'Could not send the offer.'))
    } finally {
      setOfferLoading(false)
    }
  }

  const handleOfferResponse = async (response) => {
    setOfferError('')
    setRespondLoading(true)
    try {
      await respondToOffer(candidateId, response)
      setCandidate((c) => ({
        ...c,
        offer: { ...c.offer, status: response, responded_at: new Date().toISOString() },
        status: response === 'accepted' ? 'hired' : 'offer_declined',
      }))
    } catch (err) {
      setOfferError(extractErrorMessage(err, 'Could not record the offer response.'))
    } finally {
      setRespondLoading(false)
    }
  }

  const handleAddNote = async () => {
    if (!noteText.trim()) return
    setNoteError('')
    setNoteLoading(true)
    try {
      const mentions = noteMentions.split(',').map((m) => m.trim()).filter(Boolean)
      const data = await addNote(candidateId, noteText.trim(), mentions)
      setCandidate((c) => ({ ...c, notes: [...(c.notes || []), data.note] }))
      setNoteText('')
      setNoteMentions('')
    } catch (err) {
      setNoteError(extractErrorMessage(err, 'Could not add this note.'))
    } finally {
      setNoteLoading(false)
    }
  }

  const handleDeleteNote = async (noteId) => {
    try {
      await deleteNote(candidateId, noteId)
      setCandidate((c) => ({ ...c, notes: (c.notes || []).filter((n) => n.id !== noteId) }))
    } catch (err) {
      setNoteError(extractErrorMessage(err, 'Could not delete this note.'))
    }
  }

  const handleRate = async (rating) => {
    setRatingLoading(true)
    try {
      await rateCandidate(candidateId, rating)
      setCandidate((c) => ({ ...c, rating }))
    } catch (err) {
      setNoteError(extractErrorMessage(err, 'Could not save this rating.'))
    } finally {
      setRatingLoading(false)
    }
  }

  const handleAssignInterviewer = async () => {
    setInterviewerLoading(true)
    try {
      await assignInterviewer(candidateId, interviewerInput.trim())
      setCandidate((c) => ({ ...c, assigned_interviewer: interviewerInput.trim() || null }))
    } catch (err) {
      setNoteError(extractErrorMessage(err, 'Could not assign an interviewer.'))
    } finally {
      setInterviewerLoading(false)
    }
  }

   const handleRiskCheck = async () => {
    setRiskError('')
    setRiskLoading(true)
    try {
      const data = await runRiskCheck(candidateId)
      setCandidate((c) => ({ ...c, risk_check: data }))
    } catch (err) {
      setRiskError(extractErrorMessage(err, 'Could not run the risk check.'))
    } finally {
      setRiskLoading(false)
    }
  }

  const handleCareerFit = async () => {
    setCareerFitError('')
    setCareerFitLoading(true)
    try {
      const data = await getCareerFit(candidateId)
      setCareerFit(data)
    } catch (err) {
      setCareerFitError(extractErrorMessage(err, 'Could not run the career fit analysis.'))
    } finally {
      setCareerFitLoading(false)
    }
  }

  const addSlotInput = () => setSlotInputs((prev) => [...prev, { date: '', time: '', duration: '30' }])
  const updateSlotInput = (i, field, value) =>
    setSlotInputs((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)))

  const handleProposeSlots = async () => {
    setPlanError('')
    const slots = slotInputs
      .filter((s) => s.date && s.time)
      .map((s) => {
        const start = new Date(`${s.date}T${s.time}:00Z`)
        const end = new Date(start.getTime() + Number(s.duration) * 60000)
        return { start: start.toISOString(), end: end.toISOString() }
      })
    if (slots.length === 0) {
      setPlanError('Add at least one valid date and time.')
      return
    }
    setPlanLoading(true)
    try {
      const data = await proposeInterviewSlots(candidateId, slots)
      setCandidate((c) => ({ ...c, scheduled_interview: data.scheduled_interview }))
      if (data.skipped_conflicts?.length) {
        setPlanError(`${data.skipped_conflicts.length} slot(s) skipped due to a scheduling conflict.`)
      }
    } catch (err) {
      setPlanError(extractErrorMessage(err, 'Could not propose interview slots.'))
    } finally {
      setPlanLoading(false)
    }
  }

  const handleConfirmSlot = async (slotIndex) => {
    setPlanError('')
    setPlanLoading(true)
    try {
      const data = await confirmInterviewSlot(candidateId, slotIndex)
      setCandidate((c) => ({
        ...c,
        scheduled_interview: { ...c.scheduled_interview, status: 'confirmed', confirmed_slot: data.confirmed_slot },
      }))
    } catch (err) {
      setPlanError(extractErrorMessage(err, 'Could not confirm this slot.'))
    } finally {
      setPlanLoading(false)
    }
  }

  const handleSendReminder = async () => {
    setPlanError('')
    setPlanLoading(true)
    try {
      await sendInterviewReminder(candidateId)
      setCandidate((c) => ({ ...c, scheduled_interview: { ...c.scheduled_interview, reminder_sent: true } }))
    } catch (err) {
      setPlanError(extractErrorMessage(err, 'Could not send the reminder.'))
    } finally {
      setPlanLoading(false)
    }
  }

  const handleReschedule = async () => {
    setPlanError('')
    setPlanLoading(true)
    try {
      await rescheduleInterview(candidateId)
      setCandidate((c) => ({ ...c, scheduled_interview: { ...c.scheduled_interview, status: 'cancelled', confirmed_slot: null } }))
      setSlotInputs([{ date: '', time: '', duration: '30' }])
    } catch (err) {
      setPlanError(extractErrorMessage(err, 'Could not notify the candidate of a reschedule.'))
    } finally {
      setPlanLoading(false)
    }
  }

  if (error && !candidate) return <Alert>{error}</Alert>

  if (!candidate) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 rounded bg-white animate-pulse-soft" />
        <div className="h-56 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />
      </div>
    )
  }

  const q = candidate.interview_questions

  return (
    <div>
      <Link
        to={`/jobs/${jobId}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-400 hover:text-brand-600"
      >
        <BackIcon /> Back to job
      </Link>

      <div className="mb-6">
        <ProgressTracker candidate={candidate} />
      </div>

      {/* Screening result */}
      <div className="rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-navy-700">{candidate.candidate_name}</h1>
            <p className="mt-1 text-sm text-navy-400">{candidate.candidate_email}</p>
          </div>
          <StatusPill status={candidate.status} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ScoreBadge score={candidate.match_score} band={candidate.score_band} />
          <span className="text-sm font-semibold text-navy-700">{candidate.recommendation}</span>
        </div>

        {candidate.reasoning && (
          <p className="mt-4 rounded-lg bg-navy-50/60 px-4 py-3 text-sm text-navy-700 leading-relaxed">
            {candidate.reasoning}
          </p>
        )}

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Matched skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {candidate.matched_skills?.length ? (
                candidate.matched_skills.map((s) => (
                  <span key={s} className="rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-text">
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-sm text-navy-400">None</span>
              )}
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Missing skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {candidate.missing_skills?.length ? (
                candidate.missing_skills.map((s) => (
                  <span key={s} className="rounded-full bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger-text">
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-sm text-navy-400">None</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Candidate Career Fit — which role fits them best, not just this one */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-700">Career fit across your open roles</h2>
          <Button onClick={handleCareerFit} disabled={careerFitLoading} variant="secondary" type="button">
            {careerFitLoading ? 'Analyzing…' : careerFit ? 'Re-run' : 'Run career fit analysis'}
          </Button>
        </div>
        <p className="mt-1 text-xs text-navy-400">
          Re-scores this candidate's real resume against every other active role — genuine scores, not a guess.
        </p>

        {careerFitError && <div className="mt-3"><Alert>{careerFitError}</Alert></div>}

        {careerFit && (
          <div className="mt-4">
            {careerFit.better_fit_elsewhere && (
              <div className="mb-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-2.5">
                <p className="text-sm font-semibold text-brand-700">
                  This candidate may fit "{careerFit.fits[0].job_title}" better than the role they applied to.
                </p>
              </div>
            )}
            <div className="space-y-2">
              {careerFit.fits.map((f, i) => (
                <div key={f.job_id} className="flex items-center justify-between rounded-lg border border-navy-50 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    {i === 0 && <span className="text-warn">★</span>}
                    <span className="text-sm font-semibold text-navy-700">{f.job_title}</span>
                    {f.is_original_job && (
                      <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-400">
                        Applied here
                      </span>
                    )}
                  </div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                    {f.match_score}%
                  </span>
                </div>
              ))}
            </div>
            {careerFit.scan_capped && (
              <p className="mt-2 text-xs text-navy-400">
                Scanned the {careerFit.jobs_scanned} most recent active roles (capped for speed).
              </p>
            )}
          </div>
        )}
      </div>

      {/* Hiring Risk Detector */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-700">Hiring risk check</h2>
          <Button onClick={handleRiskCheck} disabled={riskLoading} variant="secondary" type="button">
            {riskLoading ? 'Checking…' : candidate.risk_check ? 'Re-check' : 'Run risk check'}
          </Button>
        </div>
        <p className="mt-1 text-xs text-navy-400">
          Flags are extracted only from what's actually stated in the resume — nothing is guessed.
        </p>

        {riskError && <div className="mt-3"><Alert>{riskError}</Alert></div>}

        {candidate.risk_check && (
          <div className="mt-4 space-y-2">
            {candidate.risk_check.risks.length === 0 && (
              <p className="text-sm text-success-text">No risk signals detected.</p>
            )}
            {candidate.risk_check.risks.map((r, i) => (
              <div key={i} className="rounded-lg border border-warn/30 bg-warn-bg px-4 py-2.5">
                <p className="text-sm font-semibold text-warn-text">⚠ {r.message}</p>
                {r.evidence && <p className="mt-1 text-xs text-navy-400">"{r.evidence}"</p>}
              </div>
            ))}
            {candidate.risk_check.not_enough_data?.length > 0 && (
              <div className="mt-2 rounded-lg bg-navy-50/60 px-4 py-2.5">
                {candidate.risk_check.not_enough_data.map((g, i) => (
                  <p key={i} className="text-xs text-navy-400">ℹ {g}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Notes, rating, interviewer assignment — internal only, no real multi-user accounts yet */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-navy-700">Notes &amp; collaboration</h2>
        <p className="mt-1 text-xs text-navy-400">
          Mentions and assigned interviewers are free-text tags for your own reference — this project doesn't
          have separate teammate accounts yet, so nothing here sends a real notification to anyone.
        </p>

        {noteError && <div className="mt-3"><Alert>{noteError}</Alert></div>}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-navy-400">Rating</p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={ratingLoading}
                  onClick={() => handleRate(n)}
                  className={`text-2xl leading-none transition-colors ${
                    n <= (candidate.rating || 0) ? 'text-warn' : 'text-navy-100 hover:text-warn/50'
                  }`}
                  aria-label={`Rate ${n} stars`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-navy-400">Assigned interviewer</p>
            <div className="flex gap-2">
              <input
                value={interviewerInput}
                onChange={(e) => setInterviewerInput(e.target.value)}
                placeholder="e.g. Priya (typed name, not a linked account)"
                className="min-w-0 flex-1 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <Button variant="secondary" onClick={handleAssignInterviewer} disabled={interviewerLoading} type="button">
                Save
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Notes</p>
          <div className="space-y-2.5">
            {(candidate.notes || []).map((note) => (
              <div key={note.id} className="rounded-lg border border-navy-50 bg-navy-50/40 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-navy-700 leading-relaxed">{note.text}</p>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="shrink-0 text-xs font-semibold text-navy-300 hover:text-danger"
                    type="button"
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {note.mentions?.map((m) => (
                    <span key={m} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                      @{m}
                    </span>
                  ))}
                  <span className="text-[11px] text-navy-400">
                    {new Date(note.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            ))}
            {(!candidate.notes || candidate.notes.length === 0) && (
              <p className="text-sm text-navy-400">No notes yet.</p>
            )}
          </div>

          <div className="mt-3 space-y-2">
            <Textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g. Strong Java skills. Ask about microservices in Round 2."
            />
            <div className="flex gap-2">
              <input
                value={noteMentions}
                onChange={(e) => setNoteMentions(e.target.value)}
                placeholder="Tag names, comma-separated (e.g. Priya, Raj)"
                className="min-w-0 flex-1 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <Button onClick={handleAddNote} disabled={noteLoading || !noteText.trim()} type="button">
                Add note
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Interview questions */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-700">Interview questions</h2>
          {!q && (
            <Button onClick={handleGenerateQuestions} disabled={questionsLoading}>
              Generate interview questions
            </Button>
          )}
        </div>

        {questionsError && <div className="mt-3"><Alert>{questionsError}</Alert></div>}

        {questionsLoading && (
          <AgentLoader
            messages={[
              'Agent 3 is reviewing the skill gaps…',
              'Writing technical questions…',
              'Writing behavioral questions…',
            ]}
          />
        )}

        {!q && !questionsLoading && (
          <p className="mt-3 text-sm text-navy-400">
            Generate 10 personalized questions — 3 technical, 3 behavioral, 2 gap-focused, 2 coding — based
            on this candidate's profile.
          </p>
        )}

        {q && (
          <>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <QuestionGroup title="Technical" tone="brand" questions={q.technical_questions} />
              <QuestionGroup title="Behavioral" tone="success" questions={q.behavioral_questions} />
              <QuestionGroup title="Gap-focused" tone="warn" questions={q.gap_focused_questions} />
              <QuestionGroup title="Coding" tone="coding" questions={q.coding_questions} />
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-navy-50/60 px-4 py-3">
              <p className="text-sm text-navy-700">
                Send the candidate a link so <span className="font-semibold">they</span> take the interview
                themselves — Agent 6 asks these questions and captures their answers.
              </p>
              <Button variant="secondary" onClick={() => setInviteModalOpen(true)}>
                <MicIconSm /> Invite to interview
              </Button>
            </div>
          </>
        )}
      </div>

      <InterviewInviteModal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        candidateId={candidateId}
        onSent={load}
      />

      {/* Shortlist email */}
      <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-700">Shortlist email</h2>
          <Button onClick={handleSendEmail} disabled={emailLoading || candidate.email_sent}>
            {candidate.email_sent ? 'Already sent' : 'Send shortlist email'}
          </Button>
        </div>

        {emailError && <div className="mt-3"><Alert tone={candidate.email_sent ? 'warn' : 'danger'}>{emailError}</Alert></div>}

        {emailLoading && (
          <AgentLoader messages={['Agent 4 is drafting the email…', 'Sending via Gmail…']} />
        )}

        {!emailPreview && !emailLoading && !candidate.email_sent && (
          <p className="mt-3 text-sm text-navy-400">
            Send a warm, personalized shortlist invitation under your company's name. Interview questions are
            never included in this email.
          </p>
        )}

        {emailPreview && (
          <div className="mt-4 rounded-lg border border-navy-50 bg-navy-50/40 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-400">Subject</p>
            <p className="mt-1 text-sm font-semibold text-navy-700">{emailPreview.subject}</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-wide text-navy-400">Body</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-navy-700 leading-relaxed">{emailPreview.body}</p>
          </div>
        )}
      </div>

      {/* Interview evaluation (Agent 5) */}
      {candidate.evaluation && (
        <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-navy-700">Interview evaluation</h2>
            {candidate.interview_terminated_reason && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger-text">
                ⚠️ {candidate.interview_terminated_reason === 'tab_switch'
                  ? 'Ended early — left the interview tab'
                  : candidate.interview_terminated_reason === 'time_limit'
                  ? 'Ended — time limit reached'
                  : 'Ended early'}
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
              {candidate.evaluation.overall_score}%
              <span className="font-medium opacity-80">{candidate.evaluation.score_band}</span>
            </span>
            <span className="text-sm font-semibold text-navy-700">{candidate.evaluation.recommendation}</span>
          </div>

          {candidate.evaluation.summary && (
            <p className="mt-4 rounded-lg bg-navy-50/60 px-4 py-3 text-sm text-navy-700 leading-relaxed">
              {candidate.evaluation.summary}
            </p>
          )}

          {(candidate.evaluation.communication_clarity || candidate.evaluation.technical_clarity) && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <StarRating label="Communication clarity" value={candidate.evaluation.communication_clarity} />
              <StarRating label="Technical clarity" value={candidate.evaluation.technical_clarity} />
            </div>
          )}

          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Strengths</h3>
              <ul className="space-y-1.5">
                {candidate.evaluation.strengths?.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-navy-700">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-success" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Concerns</h3>
              <ul className="space-y-1.5">
                {candidate.evaluation.concerns?.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-navy-700">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warn" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {candidate.evaluation.per_question_feedback?.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-400">Per-question feedback</h3>
              <div className="space-y-2.5">
                {candidate.evaluation.per_question_feedback.map((pf, i) => (
                  <div key={i} className="rounded-lg border border-navy-50 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-navy-700">{pf.question}</p>
                      <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy-700">
                        {pf.score}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-navy-400">{pf.feedback}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Next step (Agent 7) */}
      {candidate.evaluation && (
        <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-navy-700">Next step</h2>
            {!candidate.scheduling && (
              <Button onClick={handleSchedule} disabled={scheduleLoading}>
                Decide next step
              </Button>
            )}
          </div>

          {scheduleError && <div className="mt-3"><Alert>{scheduleError}</Alert></div>}

          {scheduleLoading && (
            <AgentLoader messages={['Agent 7 is weighing the score against the role…', 'Writing the notification…']} />
          )}

          {!candidate.scheduling && !scheduleLoading && (
            <p className="mt-3 text-sm text-navy-400">
              Based on the evaluation above and this role's seniority, decide whether to move this candidate
              to an HR round, another technical round, or close them out — and notify them automatically.
            </p>
          )}

          {candidate.scheduling && (
            <div className="mt-4">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                  candidate.scheduling.next_step === 'Reject'
                    ? 'bg-danger-bg text-danger-text'
                    : 'bg-success-bg text-success-text'
                }`}
              >
                {candidate.scheduling.next_step}
              </span>
              <p className="mt-2 text-sm text-navy-700">{candidate.scheduling.reasoning}</p>

              {scheduleResult?.email && (
                <div className="mt-4 rounded-lg border border-navy-50 bg-navy-50/40 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-navy-400">Subject</p>
                  <p className="mt-1 text-sm font-semibold text-navy-700">{scheduleResult.email.subject}</p>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wide text-navy-400">Body</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-navy-700 leading-relaxed">
                    {scheduleResult.email.body}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Smart Interview Planner (scoped: single-interviewer conflict check, no real calendar integration) */}
      {candidate.scheduling && candidate.scheduling.next_step !== 'Reject' && (
        <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
          <h2 className="font-display text-lg font-bold text-navy-700">Interview scheduling</h2>
          <p className="mt-1 text-sm text-navy-400">
            Propose a few time options. Since there's no candidate-facing calendar yet, you'll manually
            record which slot they confirm outside the app.
          </p>

          {planError && <div className="mt-3"><Alert>{planError}</Alert></div>}

          {(!candidate.scheduled_interview || candidate.scheduled_interview.status === 'cancelled') && (
            <div className="mt-4 space-y-3">
              {slotInputs.map((slot, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={slot.date}
                    onChange={(e) => updateSlotInput(i, 'date', e.target.value)}
                    className="rounded-lg border border-navy-50 px-3 py-2 text-sm"
                  />
                  <input
                    type="time"
                    value={slot.time}
                    onChange={(e) => updateSlotInput(i, 'time', e.target.value)}
                    className="rounded-lg border border-navy-50 px-3 py-2 text-sm"
                  />
                  <select
                    value={slot.duration}
                    onChange={(e) => updateSlotInput(i, 'duration', e.target.value)}
                    className="rounded-lg border border-navy-50 px-3 py-2 text-sm"
                  >
                    <option value="30">30 min</option>
                    <option value="45">45 min</option>
                    <option value="60">60 min</option>
                  </select>
                </div>
              ))}
              <div className="flex gap-2">
                <Button variant="ghost" onClick={addSlotInput} type="button">+ Add another option</Button>
                <Button onClick={handleProposeSlots} disabled={planLoading} type="button">
                  {planLoading ? 'Sending…' : 'Propose slots'}
                </Button>
              </div>
            </div>
          )}

          {candidate.scheduled_interview?.status === 'proposed' && (
            <div className="mt-4">
              <p className="mb-2 text-sm text-navy-400">Proposed — mark which slot the candidate confirmed:</p>
              <div className="space-y-2">
                {candidate.scheduled_interview.proposed_slots.map((slot, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg border border-navy-50 px-4 py-2.5">
                    <span className="text-sm text-navy-700">
                      {new Date(slot.start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                    <Button variant="secondary" onClick={() => handleConfirmSlot(i)} disabled={planLoading} type="button">
                      Mark confirmed
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {candidate.scheduled_interview?.status === 'confirmed' && (
            <div className="mt-4">
              <span className="inline-flex items-center rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-text">
                Confirmed —{' '}
                {new Date(candidate.scheduled_interview.confirmed_slot.start).toLocaleString(undefined, {
                  dateStyle: 'medium', timeStyle: 'short',
                })}
              </span>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  onClick={handleSendReminder}
                  disabled={planLoading || candidate.scheduled_interview.reminder_sent}
                  type="button"
                >
                  {candidate.scheduled_interview.reminder_sent ? 'Reminder sent' : 'Send reminder'}
                </Button>
                <Button variant="ghost" onClick={handleReschedule} disabled={planLoading} type="button">
                  Reschedule
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Offer (recruiter-driven — no candidate-facing portal yet) */}
      {candidate.scheduling?.next_step === 'HR Round' && (
        <div className="mt-6 rounded-xl2 border border-navy-50 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-navy-700">Offer</h2>
            {!candidate.offer && (
              <Button onClick={handleSendOffer} disabled={offerLoading}>
                {offerLoading ? 'Sending…' : 'Send offer'}
              </Button>
            )}
          </div>

          {offerError && <div className="mt-3"><Alert>{offerError}</Alert></div>}

          {!candidate.offer && !offerLoading && (
            <p className="mt-3 text-sm text-navy-400">
              Send this candidate a real offer email. Once they respond outside the app, record their
              answer below — there's no candidate-facing acceptance portal yet, so this is logged manually.
            </p>
          )}

          {offerLoading && <AgentLoader messages={['Writing the offer email…', 'Sending via Gmail…']} />}

          {candidate.offer && (
            <div className="mt-4">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                  candidate.offer.status === 'accepted'
                    ? 'bg-success-bg text-success-text'
                    : candidate.offer.status === 'declined'
                    ? 'bg-danger-bg text-danger-text'
                    : 'bg-brand-50 text-brand-700'
                }`}
              >
                {candidate.offer.status === 'sent' ? 'Offer sent — awaiting response' : `Offer ${candidate.offer.status}`}
              </span>

              {candidate.offer.subject && (
                <div className="mt-4 rounded-lg border border-navy-50 bg-navy-50/40 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-navy-400">Subject</p>
                  <p className="mt-1 text-sm font-semibold text-navy-700">{candidate.offer.subject}</p>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wide text-navy-400">Body</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-navy-700 leading-relaxed">{candidate.offer.body}</p>
                </div>
              )}

              {candidate.offer.status === 'sent' && (
                <div className="mt-4">
                  <p className="mb-2 text-sm text-navy-400">
                    Once the candidate replies outside the app, record their answer here:
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => handleOfferResponse('accepted')}
                      disabled={respondLoading}
                    >
                      Mark accepted
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleOfferResponse('declined')}
                      disabled={respondLoading}
                    >
                      Mark declined
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function StarRating({ label, value }) {
  const filled = Math.round(value || 0)
  return (
    <div className="rounded-lg bg-navy-50/60 px-4 py-3">
      <p className="text-xs font-bold uppercase tracking-wide text-navy-400">{label}</p>
      <p className="mt-1 text-lg leading-none tracking-wide" aria-label={`${filled} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= filled ? 'text-warn' : 'text-navy-100'}>
            ★
          </span>
        ))}
      </p>
    </div>
  )
}

function QuestionGroup({ title, tone, questions }) {
  const tones = {
    brand: 'text-brand-700 bg-brand-50',
    success: 'text-success-text bg-success-bg',
    warn: 'text-warn-text bg-warn-bg',
    coding: 'text-navy-700 bg-navy-100',
  }
  return (
    <div>
      <h3 className={`mb-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${tones[tone]}`}>
        {title}
      </h3>
      <ol className="space-y-2.5">
        {questions?.map((qs, i) => (
          <li key={i} className="text-sm text-navy-700 leading-snug">
            <span className="mr-1.5 font-semibold text-navy-400">{i + 1}.</span>
            {qs}
          </li>
        ))}
      </ol>
    </div>
  )
}

function MicIconSm() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <rect x="5.5" y="1.5" width="4" height="7" rx="2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3 7.5a4.5 4.5 0 009 0M7.5 12v1.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function BackIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M8.5 2.5L3.5 7l5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
