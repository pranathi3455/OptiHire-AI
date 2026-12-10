import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Field, Input, Button, Alert } from '../components/FormControls'
import { verifyOtp, resendOtp } from '../api/auth'
import { extractErrorMessage } from '../api/client'

export default function VerifyOtp() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const email = params.get('email') || ''
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)
    try {
      await verifyOtp({ email, otp })
      navigate('/login')
    } catch (err) {
      setError(extractErrorMessage(err, 'That code is invalid or has expired.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setNotice('')
    setResending(true)
    try {
      await resendOtp({ email })
      setNotice('A new code is on its way to your inbox.')
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not resend the code.'))
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Verify your email"
      title="Enter the 6-digit code"
      subtitle={email ? `Sent to ${email}` : 'Check your inbox for the verification code.'}
    >
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <form onSubmit={handleSubmit}>
        <Field label="Verification code">
          <Input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="tracking-[0.5em] text-center text-lg font-semibold"
          />
        </Field>
        <Button type="submit" className="w-full mt-2" disabled={loading || otp.length !== 6}>
          {loading ? 'Verifying…' : 'Verify email'}
        </Button>
      </form>
      <button
        onClick={handleResend}
        disabled={resending}
        className="mt-5 w-full text-center text-sm font-semibold text-brand-600 hover:underline disabled:opacity-50"
      >
        {resending ? 'Sending…' : "Didn't get a code? Resend it"}
      </button>
      <p className="mt-4 text-center text-sm text-navy-400">
        <Link to="/login" className="font-semibold text-brand-600 hover:underline">
          Back to login
        </Link>
      </p>
    </AuthLayout>
  )
}
