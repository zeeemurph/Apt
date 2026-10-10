import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'

function Login() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', userName: '', password: '', role: 'sublessee' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const isSignup = mode === 'signup'

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function switchMode() {
    setMode(isSignup ? 'login' : 'signup')
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const body = isSignup
      ? form
      : { userName: form.userName, password: form.password }

    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Something went wrong')
        return
      }
      login(data)
      navigate('/')
    } catch {
      setError('Could not reach the server. Is it running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth">
      <p className="eyebrow">YOUR NITTANY LEASING ACCOUNT</p>
      <h1>{isSignup ? 'Create an Account' : 'Sign In'}</h1>

      <p className="page-intro">{isSignup ? "Make room for your next chapter in State College." : "Welcome back. Your next place is waiting."}</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {isSignup && (
          <label>
            Name
            <input name="name" value={form.name} onChange={handleChange} required />
          </label>
        )}

        <label>
          Username
          <input name="userName" value={form.userName} onChange={handleChange} autoComplete="username" required />
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            minLength={isSignup ? 8 : undefined}
            required
          />
        </label>

        {isSignup && (
          <fieldset className="auth-role">
            <legend>I want to…</legend>
            <label>
              <input
                type="radio"
                name="role"
                value="sublessee"
                checked={form.role === 'sublessee'}
                onChange={handleChange}
              />
              Find a sublet
            </label>
            <label>
              <input
                type="radio"
                name="role"
                value="subleaser"
                checked={form.role === 'subleaser'}
                onChange={handleChange}
              />
              Sublet my place
            </label>
          </fieldset>
        )}

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Please wait…' : isSignup ? 'Create Account' : 'Sign In'}
        </button>
      </form>

      <p className="auth-switch">
        {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
        <button type="button" className="auth-switch-button" onClick={switchMode}>
          {isSignup ? 'Sign in' : 'Create one'}
        </button>
      </p>
    </section>
  )
}

export default Login
