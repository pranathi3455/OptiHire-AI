import { useEffect, useRef, useState } from 'react'
import PageHeader from '../components/PageHeader'
import { CandidatesBadge } from '../components/HeaderIllustrations'
import { Field, Input, Button, Alert } from '../components/FormControls'
import Avatar from '../components/Avatar'
import { useAuth } from '../context/AuthContext'
import { requestChangePasswordOtp, confirmChangePasswordOtp, uploadLogo, removeLogo, updateProfile } from '../api/auth'
import { getRecruitmentSettings, updateRecruitmentSettings } from '../api/settings'
import { extractErrorMessage } from '../api/client'

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'recruitment', label: 'Recruitment', icon: RecruitmentIcon },
  { id: 'security', label: 'Security', icon: LockIcon },
]

export default function Settings() {
  const { company, updateCompany } = useAuth()
  const [tab, setTab] = useState('profile')

  return (
    <div>
      <PageHeader
        eyebrow="Your account"
        title="Settings"
        subtitle="Manage your profile, logo, and account security."
        illustration={<CandidatesBadge />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-6">
        <nav className="rounded-xl2 border border-navy-50 bg-white p-2 shadow-card h-fit sm:sticky sm:top-6">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors ${tab === t.id ? 'bg-brand-50 text-brand-700' : 'text-navy-400 hover:bg-navy-50 hover:text-navy-700'
                }`}
            >
              <t.icon />
              {t.label}
            </button>
          ))}
        </nav>

        <div>
          {tab === 'profile' && <ProfilePanel company={company} updateCompany={updateCompany} />}
          {tab === 'recruitment' && <RecruitmentPanel />}
          {tab === 'security' && <SecurityPanel />}
        </div>
      </div>
    </div>
  )
}

function PanelHeader({ title, subtitle }) {
  return (
    <div>
      <h2 className="font-display text-lg font-bold text-navy-700">{title}</h2>
      {subtitle && <p className="text-xs text-navy-400">{subtitle}</p>}
    </div>
  )
}

function ProfilePanel({ company, updateCompany }) {
  const fileInputRef = useRef(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [uploading, setUploading] = useState(false)

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setSuccess('')

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      return
    }
    if (file.size > 300_000) {
      setError('Image is too large — please use one under ~300KB.')
      return
    }

    const reader = new FileReader()
    reader.onload = async () => {
      setUploading(true)
      try {
        const data = await uploadLogo(reader.result)
        updateCompany({ company_logo_url: data.company_logo_url })
        setSuccess('Logo updated.')
      } catch (err) {
        setError(extractErrorMessage(err, 'Could not upload the logo.'))
      } finally {
        setUploading(false)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemove = async () => {
    setError('')
    setSuccess('')
    setUploading(true)
    try {
      await removeLogo()
      updateCompany({ company_logo_url: null })
      setSuccess('Logo removed.')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not remove the logo.'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl2 border border-navy-50 bg-white shadow-card">
      <div className="h-1.5 w-full bg-brand-gradient" />
      <div className="p-6">
        <PanelHeader title="Profile" subtitle="Your personal and company details" />

        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        {success && <div className="mt-4"><Alert tone="success">{success}</Alert></div>}

        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-dashed border-navy-100 bg-navy-50/40 p-4 sm:flex-row sm:items-center">
          <Avatar name={company?.company_name} logoUrl={company?.company_logo_url} size={64} />
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-navy-400">PNG or JPG, under ~300KB. Shown next to your company name across the app.</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                {uploading ? 'Uploading…' : 'Upload new'}
              </Button>
              {company?.company_logo_url && (
                <Button type="button" variant="ghost" onClick={handleRemove} disabled={uploading}>
                  Delete
                </Button>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </div>
          </div>
        </div>

        <ProfileFieldsForm company={company} updateCompany={updateCompany} />
      </div>
    </div>
  )
}

function ProfileFieldsForm({ company, updateCompany }) {
  const [companyName, setCompanyName] = useState(company?.company_name || '')
  const [fullName, setFullName] = useState(company?.full_name || '')
  const [phoneNumber, setPhoneNumber] = useState(company?.phone_number || '')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  const dirty =
    companyName !== (company?.company_name || '') ||
    fullName !== (company?.full_name || '') ||
    phoneNumber !== (company?.phone_number || '')

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!companyName.trim() || !fullName.trim()) {
      setError('Company name and full name cannot be empty.')
      return
    }
    setSaving(true)
    try {
      await updateProfile({
        company_name: companyName.trim(),
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim(),
      })
      updateCompany({
        company_name: companyName.trim(),
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim(),
      })
      setSuccess('Profile updated.')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update your profile.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="mt-6 border-t border-navy-50 pt-5">
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {success && <div className="mb-4"><Alert tone="success">{success}</Alert></div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" />
        </Field>
        <Field label="Company name">
          <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" />
        </Field>
        <Field label="Phone number">
          <Input
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </Field>
      </div>

      <div className="rounded-lg bg-navy-50/60 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-400">Email</p>
        <p className="mt-1 text-sm font-semibold text-navy-700">{company?.email}</p>
        <p className="mt-0.5 text-xs text-navy-400">Email can't be changed here yet.</p>
      </div>

      <Button type="submit" className="mt-5 w-full sm:w-auto" disabled={saving || !dirty}>
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}

function SecurityPanel() {
  const [step, setStep] = useState('form') // 'form' | 'otp' | 'done'
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRequestOtp = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      const data = await requestChangePasswordOtp({ current_password: currentPassword, new_password: newPassword })
      setSuccess(data.message)
      setStep('otp')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not verify your current password.'))
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmOtp = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await confirmChangePasswordOtp(otp)
      setStep('done')
      setCurrentPassword('')
      setNewPassword('')
      setOtp('')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not verify that code.'))
    } finally {
      setLoading(false)
    }
  }

  const handleStartOver = () => {
    setStep('form')
    setError('')
    setSuccess('')
    setOtp('')
  }

  return (
    <div className="overflow-hidden rounded-xl2 border border-navy-50 bg-white shadow-card max-w-md">
      <div className="h-1.5 w-full bg-brand-gradient" />
      <div className="p-6">
        <PanelHeader title="Change password" />

        <div className="mt-3 flex items-center gap-2">
          <StepDot state={step === 'form' ? 'active' : 'done'} label="Verify" />
          <span className="h-px w-5 bg-navy-100" />
          <StepDot state={step === 'done' ? 'done' : step === 'otp' ? 'active' : 'upcoming'} label="Confirm" />
        </div>
        <p className="mt-3 text-xs text-navy-400">
          Protected by 2-step verification — we'll email you a code before the change takes effect.
        </p>

        {error && <div className="mt-4"><Alert>{error}</Alert></div>}

        {step === 'form' && (
          <form onSubmit={handleRequestOtp} className="mt-4">
            <Field label="Current password">
              <Input
                required
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <Field label="New password" hint="At least 8 characters.">
              <Input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Verifying…' : 'Send verification code'}
            </Button>
          </form>
        )}

        {step === 'otp' && (
          <div className="mt-4">
            {success && <div className="mb-4"><Alert tone="success">{success}</Alert></div>}
            <form onSubmit={handleConfirmOtp}>
              <Field label="Verification code" hint="Check your inbox — it expires in 10 minutes.">
                <Input
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                />
              </Field>
              <div className="flex items-center gap-2">
                <Button type="submit" className="flex-1" disabled={loading || otp.length !== 6}>
                  {loading ? 'Confirming…' : 'Confirm & change password'}
                </Button>
                <Button type="button" variant="ghost" onClick={handleStartOver}>
                  Start over
                </Button>
              </div>
            </form>
          </div>
        )}

        {step === 'done' && (
          <div className="mt-4">
            <Alert tone="success">Password changed successfully.</Alert>
            <Button type="button" variant="secondary" className="mt-3" onClick={handleStartOver}>
              Change it again
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}


function RecruitmentPanel() {
  const DEFAULT_SETTINGS = {
    hiring_preferences: {
      default_job_type: 'Full-time',
      default_work_mode: 'Hybrid',
      minimum_experience_years: 0,
      maximum_experience_years: 10,
    },
    ai_screening: {
      minimum_match_score: 70,
      show_matched_skills: true,
      show_missing_skills: true,
      compare_experience: true,
      require_approval_before_shortlisting: true,
    },
    interview: {
      default_duration_minutes: 30,
      send_reminders: true,
    },
    notifications: {
      new_applications: true,
      screening_complete: true,
      interview_reminders: true,
    },
    pipeline: {
      stages: ['Applied', 'Screening', 'Shortlisted', 'Interview', 'Offered', 'Hired', 'Rejected'],
    },
  }

  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        const data = await getRecruitmentSettings()
        if (active && data.settings) {
          setSettings(data.settings)
        }
      } catch (err) {
        if (active) {
          setError(extractErrorMessage(err, 'Could not load recruitment settings.'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSettings()

    return () => {
      active = false
    }
  }, [])

  const updateSection = (section, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }))
  }
  const handleSave = async () => {
    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const data = await updateRecruitmentSettings(settings)
      setSettings(data.settings || settings)
      setSuccess('Recruitment settings saved successfully.')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save recruitment settings.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="rounded-xl2 border border-navy-50 bg-white p-6 shadow-card text-sm text-navy-400">Loading recruitment settings...</div>
  }

  return (
    <div className="rounded-xl2 border border-navy-50 bg-white shadow-card overflow-hidden">
      <div className="h-1.5 w-full bg-brand-gradient" />
      <div className="p-6">
        <PanelHeader
          title="Recruitment Settings"
          subtitle="Configure your company's hiring preferences and recruitment workflow."
        />

        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        {success && <div className="mt-4"><Alert tone="success">{success}</Alert></div>}


        <div className="mt-6 border-t border-navy-50 pt-5">
          <h3 className="text-sm font-bold text-navy-700">Hiring Preferences</h3>
          <p className="mt-1 text-xs text-navy-400">Set your default requirements for new hiring workflows.</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Default job type">
              <select
                className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-sm"
                value={settings.hiring_preferences.default_job_type}
                onChange={(e) => updateSection('hiring_preferences', 'default_job_type', e.target.value)}
              >
                {['Full-time', 'Part-time', 'Contract', 'Internship'].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </Field>

            <Field label="Default work mode">
              <select
                className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-sm"
                value={settings.hiring_preferences.default_work_mode}
                onChange={(e) => updateSection('hiring_preferences', 'default_work_mode', e.target.value)}
              >
                {['On-site', 'Remote', 'Hybrid'].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </Field>

            <Field label="Minimum experience (years)">
              <Input
                type="number"
                min="0"
                max="50"
                value={settings.hiring_preferences.minimum_experience_years}
                onChange={(e) => updateSection('hiring_preferences', 'minimum_experience_years', Number(e.target.value))}
              />
            </Field>

            <Field label="Maximum experience (years)">
              <Input
                type="number"
                min="0"
                max="50"
                value={settings.hiring_preferences.maximum_experience_years}
                onChange={(e) => updateSection('hiring_preferences', 'maximum_experience_years', Number(e.target.value))}
              />
            </Field>
          </div>
        </div>


        <div className="mt-6 border-t border-navy-50 pt-5">
          <h3 className="text-sm font-bold text-navy-700">AI Screening</h3>
          <p className="mt-1 text-xs text-navy-400">Configure how candidates are filtered and presented.</p>

          <div className="mt-4">
            <Field label="Minimum candidate match score (%)">
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.ai_screening.minimum_match_score}
                  onChange={(e) => updateSection('ai_screening', 'minimum_match_score', Number(e.target.value))}
                  className="w-full accent-brand-600"
                />
                <span className="min-w-12 text-sm font-bold text-brand-700">
                  {settings.ai_screening.minimum_match_score}%
                </span>
              </div>
              <p className="mt-1 text-xs text-navy-400">
                Candidates below this score are excluded from bulk shortlisting.
              </p>
            </Field>
          </div>

          <div className="mt-4 space-y-3">
            {[
              ['show_matched_skills', 'Show matched skills'],
              ['show_missing_skills', 'Show missing skills'],
              ['compare_experience', 'Compare candidate experience'],
              ['require_approval_before_shortlisting', 'Require approval before shortlisting'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-3 text-sm text-navy-700">
                <input
                  type="checkbox"
                  checked={settings.ai_screening[key]}
                  onChange={(e) => updateSection('ai_screening', key, e.target.checked)}
                  className="h-4 w-4 accent-brand-600"
                />
                {label}
              </label>
            ))}
          </div>

          <p className="mt-3 text-xs text-navy-400">
            Note: The approval option is currently saved as a preference; approval enforcement in the shortlisting workflow is not yet implemented.
          </p>
        </div>


        <div className="mt-6 border-t border-navy-50 pt-5">
          <h3 className="text-sm font-bold text-navy-700">Interview Settings</h3>
          <p className="mt-1 text-xs text-navy-400">
            Set your default interview preferences.
          </p>

          <div className="mt-4">
            <Field label="Default interview duration">
              <select
                className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-sm"
                value={settings.interview.default_duration_minutes}
                onChange={(e) =>
                  updateSection('interview', 'default_duration_minutes', Number(e.target.value))
                }
              >
                {[15, 30, 45, 60, 90].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <label className="mt-4 flex items-center gap-3 text-sm text-navy-700">
            <input
              type="checkbox"
              checked={settings.interview.send_reminders}
              onChange={(e) =>
                updateSection('interview', 'send_reminders', e.target.checked)
              }
              className="h-4 w-4 accent-brand-600"
            />
            Enable interview reminders
          </label>
        </div>


        <div className="mt-6 border-t border-navy-50 pt-5">
          <h3 className="text-sm font-bold text-navy-700">Notification Preferences</h3>
          <p className="mt-1 text-xs text-navy-400">
            Choose which recruitment events you want to receive notifications about.
          </p>

          <div className="mt-4 space-y-4">
            {[
              ['new_applications', 'New Applications', 'When candidates apply for your jobs.'],
              ['screening_complete', 'Screening Completed', 'When AI candidate screening is completed.'],
              ['interview_reminders', 'Interview Reminders', 'Reminders for upcoming interviews.'],
            ].map(([key, label, description]) => (
              <label key={key} className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={settings.notifications[key]}
                  onChange={(e) =>
                    updateSection('notifications', key, e.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-navy-700">
                    {label}
                  </span>
                  <span className="block text-xs text-navy-400">
                    {description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>


        <div className="mt-6 border-t border-navy-50 pt-5">
          <h3 className="text-sm font-bold text-navy-700">Recruitment Pipeline</h3>
          <p className="mt-1 text-xs text-navy-400">
            Customize the stages candidates move through during recruitment.
          </p>

          <div className="mt-4">
            <Field label="Pipeline stages" hint="Enter one stage per line. Use between 1 and 15 unique stages.">
              <textarea
                rows={7}
                value={settings.pipeline.stages.join('\n')}
                onChange={(e) =>
                  updateSection(
                    'pipeline',
                    'stages',
                    e.target.value.split('\n').map((stage) => stage.trim()).filter(Boolean)
                  )
                }
                className="w-full rounded-lg border border-navy-100 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                placeholder={'Applied\nScreening\nShortlisted\nInterview\nOffered\nHired\nRejected'}
              />
            </Field>
          </div>

          <p className="mt-2 text-xs text-navy-400">
            Changes are saved as your company's preferred pipeline stages.
          </p>
        </div>



        <div className="mt-6">
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function StepDot({ state, label }) {
  const textTone = { active: 'text-brand-700', done: 'text-navy-700', upcoming: 'text-navy-300' }
  const dotTone = { active: 'bg-brand-500', done: 'bg-navy-700', upcoming: 'bg-navy-200' }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${textTone[state]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotTone[state]}`} />
      {label}
    </span>
  )
}

function RecruitmentIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="6" cy="5" r="2.2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.8 13c.5-2.5 2-3.7 4.2-3.7s3.7 1.2 4.2 3.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M11 5.5h3.2M12.6 3.9v3.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function UserIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="5.2" r="2.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2.8 13c.7-3 2.6-4.2 5.2-4.2s4.5 1.2 5.2 4.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="3.2" y="7" width="9.6" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.2 7V4.8a2.8 2.8 0 015.6 0V7" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}