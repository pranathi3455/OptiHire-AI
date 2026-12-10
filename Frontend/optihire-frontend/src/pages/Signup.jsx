import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Field, Input, Button, Alert } from '../components/FormControls'
import { signup } from '../api/auth'
import { extractErrorMessage } from '../api/client'

export default function Signup() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ company_name: '', full_name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      await signup(form)
      navigate(`/verify-otp?email=${encodeURIComponent(form.email)}`)
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create your account. Please check your details and try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your company account"
      subtitle="Set up OptiHire AI for your talent acquisition team."
    >
      {error && <Alert>{error}</Alert>}
      <form onSubmit={handleSubmit}>
        <Field label="Company name">
          <Input
            required
            value={form.company_name}
            onChange={update('company_name')}
            placeholder="Acme Talent Co."
          />
        </Field>
        <Field label="Your full name">
          <Input required value={form.full_name} onChange={update('full_name')} placeholder="Jordan Lee" />
        </Field>
        <Field label="Work email">
          <Input
            required
            type="email"
            value={form.email}
            onChange={update('email')}
            placeholder="jordan@acmetalent.com"
          />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <Input
            required
            type="password"
            minLength={8}
            value={form.password}
            onChange={update('password')}
            placeholder="••••••••"
          />
        </Field>
        <Button type="submit" className="w-full mt-2" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-navy-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-600 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
