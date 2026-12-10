import { useEffect, useState } from 'react'
import {
  listQuestions, createQuestion, updateQuestion, deleteQuestion, toggleFavoriteQuestion,
  listQuestionSets, createQuestionSet, deleteQuestionSet,
} from '../api/questionLibrary'
import { extractErrorMessage } from '../api/client'
import { Field, Input, Textarea, Button, Alert } from '../components/FormControls'
import PageHeader from '../components/PageHeader'

const DIFFICULTIES = ['Easy', 'Medium', 'Hard']

function QuestionForm({ onSubmit, initial, onCancel }) {
  const [text, setText] = useState(initial?.question_text || '')
  const [role, setRole] = useState(initial?.role || '')
  const [skill, setSkill] = useState(initial?.skill || '')
  const [difficulty, setDifficulty] = useState(initial?.difficulty || 'Medium')
  const [experienceLevel, setExperienceLevel] = useState(initial?.experience_level || '')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    onSubmit({ question_text: text.trim(), role, skill, difficulty, experience_level: experienceLevel })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="Question">
        <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Explain how you'd design a rate limiter." />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Role"><Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Backend Engineer" /></Field>
        <Field label="Skill"><Input value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="e.g. System Design" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Difficulty">
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full rounded-lg border border-navy-100 px-3 py-2 text-sm">
            {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Experience level"><Input value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)} placeholder="e.g. Mid-level" /></Field>
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">{initial ? 'Save changes' : 'Add question'}</Button>
      </div>
    </form>
  )
}

export default function QuestionLibrary() {
  const [tab, setTab] = useState('browse') // 'browse' | 'sets'
  const [questions, setQuestions] = useState(null)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ role: '', skill: '', difficulty: '', q: '', favorite: false })
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [setName, setSetName] = useState('')
  const [savingSet, setSavingSet] = useState(false)

  const [sets, setSets] = useState(null)

  const loadQuestions = () => {
    const params = { ...filters }
    if (!params.favorite) delete params.favorite
    else params.favorite = 'true'
    Object.keys(params).forEach((k) => !params[k] && delete params[k])
    listQuestions(params)
      .then((data) => setQuestions(data.questions))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load the question library.')))
  }

  const loadSets = () => {
    listQuestionSets()
      .then((data) => setSets(data.sets))
      .catch((err) => setError(extractErrorMessage(err, 'Could not load saved sets.')))
  }

  useEffect(() => { loadQuestions() }, [filters]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab === 'sets') loadSets() }, [tab])

  const handleAdd = async (payload) => {
    try {
      await createQuestion(payload)
      setShowAddForm(false)
      loadQuestions()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not add this question.'))
    }
  }

  const handleUpdate = async (id, payload) => {
    try {
      await updateQuestion(id, payload)
      setEditingId(null)
      loadQuestions()
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update this question.'))
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteQuestion(id)
      setQuestions((prev) => prev.filter((q) => q._id !== id))
      setSelectedIds((prev) => prev.filter((qid) => qid !== id))
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete this question.'))
    }
  }

  const handleToggleFavorite = async (q) => {
    try {
      await toggleFavoriteQuestion(q._id, !q.is_favorite)
      setQuestions((prev) => prev.map((item) => (item._id === q._id ? { ...item, is_favorite: !q.is_favorite } : item)))
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update favorite status.'))
    }
  }

  const toggleSelected = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))

  const handleSaveSet = async () => {
    if (!setName.trim() || selectedIds.length === 0) return
    setSavingSet(true)
    try {
      await createQuestionSet(setName.trim(), selectedIds)
      setSetName('')
      setSelectedIds([])
      setTab('sets')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save this set.'))
    } finally {
      setSavingSet(false)
    }
  }

  const handleDeleteSet = async (setId) => {
    try {
      await deleteQuestionSet(setId)
      setSets((prev) => prev.filter((s) => s._id !== setId))
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete this set.'))
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Your own curated bank"
        title="Interview Question Library"
        subtitle="Separate from the AI-generated per-candidate questions — search, filter, edit, and save your own favorite sets."
      />

      {error && <Alert>{error}</Alert>}

      <div className="mb-4 inline-flex rounded-lg bg-navy-50 p-1">
        {['browse', 'sets'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              tab === t ? 'bg-white text-navy-700 shadow-sm' : 'text-navy-400 hover:text-navy-700'
            }`}
          >
            {t === 'browse' ? 'Browse questions' : 'Saved sets'}
          </button>
        ))}
      </div>

      {tab === 'browse' && (
        <>
          <div className="rounded-xl2 border border-navy-50 bg-white p-4 shadow-card">
            <div className="flex flex-wrap gap-2">
              <input
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                placeholder="Search question text…"
                className="min-w-0 flex-1 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <input
                value={filters.role}
                onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
                placeholder="Role"
                className="w-40 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <input
                value={filters.skill}
                onChange={(e) => setFilters((f) => ({ ...f, skill: e.target.value }))}
                placeholder="Skill"
                className="w-40 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <select
                value={filters.difficulty}
                onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
                className="rounded-lg border border-navy-100 px-3 py-2 text-sm"
              >
                <option value="">Any difficulty</option>
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <label className="flex items-center gap-1.5 rounded-lg border border-navy-100 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={filters.favorite}
                  onChange={(e) => setFilters((f) => ({ ...f, favorite: e.target.checked }))}
                />
                Favorites only
              </label>
              <Button type="button" onClick={() => setShowAddForm((v) => !v)}>
                {showAddForm ? 'Close' : '+ Add question'}
              </Button>
            </div>

            {showAddForm && (
              <div className="mt-4 border-t border-navy-50 pt-4">
                <QuestionForm onSubmit={handleAdd} onCancel={() => setShowAddForm(false)} />
              </div>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl2 border border-brand-100 bg-brand-50 p-4">
              <span className="text-sm font-semibold text-brand-700">{selectedIds.length} selected</span>
              <input
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                placeholder="Name this set…"
                className="min-w-0 flex-1 rounded-lg border border-navy-100 px-3 py-2 text-sm"
              />
              <Button onClick={handleSaveSet} disabled={savingSet || !setName.trim()}>
                Save as set
              </Button>
              <Button variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            {questions === null && !error && (
              [...Array(3)].map((_, i) => <div key={i} className="h-20 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />)
            )}

            {questions?.length === 0 && (
              <div className="rounded-xl2 border border-navy-50 bg-white p-8 text-center shadow-card">
                <p className="text-sm text-navy-400">No questions match these filters yet. Add your first one above.</p>
              </div>
            )}

            {questions?.map((q) =>
              editingId === q._id ? (
                <div key={q._id} className="rounded-xl2 border border-navy-50 bg-white p-4 shadow-card">
                  <QuestionForm initial={q} onSubmit={(payload) => handleUpdate(q._id, payload)} onCancel={() => setEditingId(null)} />
                </div>
              ) : (
                <div key={q._id} className="rounded-xl2 border border-navy-50 bg-white p-4 shadow-card">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(q._id)}
                      onChange={() => toggleSelected(q._id)}
                      className="mt-1 h-4 w-4 accent-brand-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-navy-700">{q.question_text}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {q.role && <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{q.role}</span>}
                        {q.skill && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{q.skill}</span>}
                        <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{q.difficulty}</span>
                        {q.experience_level && <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{q.experience_level}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => handleToggleFavorite(q)} className={`text-lg ${q.is_favorite ? 'text-warn' : 'text-navy-100 hover:text-warn/50'}`} type="button">★</button>
                      <button onClick={() => setEditingId(q._id)} className="rounded-lg p-1.5 text-xs font-semibold text-navy-400 hover:bg-navy-50" type="button">Edit</button>
                      <button onClick={() => handleDelete(q._id)} className="rounded-lg p-1.5 text-xs font-semibold text-navy-300 hover:bg-danger/10 hover:text-danger" type="button">Delete</button>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </>
      )}

      {tab === 'sets' && (
        <div className="space-y-3">
          {sets === null && !error && (
            [...Array(2)].map((_, i) => <div key={i} className="h-24 rounded-xl2 bg-white border border-navy-50 animate-pulse-soft" />)
          )}
          {sets?.length === 0 && (
            <div className="rounded-xl2 border border-navy-50 bg-white p-8 text-center shadow-card">
              <p className="text-sm text-navy-400">No saved sets yet — select questions in "Browse questions" and save them as a set.</p>
            </div>
          )}
          {sets?.map((s) => (
            <div key={s._id} className="rounded-xl2 border border-navy-50 bg-white p-4 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-sm font-bold text-navy-700">{s.name}</p>
                <button onClick={() => handleDeleteSet(s._id)} className="text-xs font-semibold text-navy-300 hover:text-danger" type="button">
                  Delete set
                </button>
              </div>
              <ol className="mt-3 space-y-2">
                {s.questions.map((q, i) => (
                  <li key={q._id} className="text-sm text-navy-700">
                    <span className="mr-1.5 font-semibold text-navy-400">{i + 1}.</span>{q.question_text}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}