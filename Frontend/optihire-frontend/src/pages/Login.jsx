import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Field, Input, Button, Alert } from '../components/FormControls'
import GoogleSignInButton from '../components/GoogleSignInButton'
import { login, googleLogin } from '../api/auth'
import { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const navigate = useNavigate()
  const { loginSession } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [unverified, setUnverified] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const update = (key) => (e) => {
    setUnverified(false)
    setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setUnverified(false)
    setLoading(true)
    try {
      const data = await login(form)
      loginSession(data.access_token, data.company)
      navigate('/dashboard')
    } catch (err) {
      const status = err?.response?.status
      if (status === 403) {
        setError('Please verify your email before logging in.')
        setUnverified(true)
      } else {
        setError(extractErrorMessage(err, 'Invalid email or password.'))
      }
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleCredential = useCallback(
    async (idToken) => {
      setError('')
      setGoogleLoading(true)
      try {
        const data = await googleLogin(idToken)
        loginSession(data.access_token, data.company)
        navigate('/dashboard')
      } catch (err) {
        setError(extractErrorMessage(err, 'Could not sign in with Google.'))
      } finally {
        setGoogleLoading(false)
      }
    },
    [loginSession, navigate]
  )

  return (
    <AuthLayout eyebrow="Welcome back" title="Log in to OptiHire AI" subtitle="Pick up where your pipeline left off.">
      {error && (
        <Alert>
          {error}
          {unverified && (
            <>
              {' '}
              <Link
                to={`/verify-otp?email=${encodeURIComponent(form.email)}`}
                className="font-semibold underline underline-offset-2"
              >
                Verify it now
              </Link>
            </>
          )}
        </Alert>
      )}

      <div className="mb-5 flex justify-center">
        <GoogleSignInButton onCredential={handleGoogleCredential} />
      </div>
      {googleLoading && <p className="mb-4 text-center text-xs text-navy-400">Signing you in…</p>}

      <div className="mb-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-navy-50" />
        <span className="text-xs font-semibold text-navy-400">or</span>
        <span className="h-px flex-1 bg-navy-50" />
      </div>

      <form onSubmit={handleSubmit}>
        <Field label="Email">
          <Input required type="email" value={form.email} onChange={update('email')} placeholder="you@company.com" />
        </Field>
        <Field
          label="Password"
          hint={
            <Link to="/forgot-password" className="font-semibold text-brand-600 hover:underline">
              Forgot password?
            </Link>
          }
        >
          <Input required type="password" value={form.password} onChange={update('password')} placeholder="••••••••" />
        </Field>
        <Button type="submit" className="w-full mt-2" disabled={loading}>
          {loading ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-navy-400">
        New to OptiHire?{' '}
        <Link to="/signup" className="font-semibold text-brand-600 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
