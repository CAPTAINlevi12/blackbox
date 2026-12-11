import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
} from 'lucide-react'
import { authHref, finishAccountChange, notifyAccountChange, type AccountRoute } from './accountRoutes'
import { message, openWorkspace, post, type Session } from './lesson'
import './auth.css'

const titles = {
  'sign-in': 'Sign in',
  'sign-up': 'Create an account',
  forgot: 'Forgot your password?',
  verify: 'Finish your account',
  reset: 'Choose a new password',
  account: 'Your account',
}

function PasswordField({
  label,
  value,
  change,
  fresh = false,
  confirm = false,
}: {
  label: string
  value: string
  change: (v: string) => void
  fresh?: boolean
  confirm?: boolean
}) {
  const [shown, setShown] = useState(false)
  return (
    <label className="auth-field">
      <span>{label}</span>
      <span className="password-input">
        <input
          aria-label={label}
          type={shown ? 'text' : 'password'}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          required
          minLength={fresh ? 15 : 1}
          maxLength={128}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        <button
          type="button"
          aria-label={`${shown ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {fresh && !confirm && <small>Use a passphrase of 15–128 characters.</small>}
    </label>
  )
}

function NotebookDrawing() {
  return (
    <svg
      className="auth-drawing"
      viewBox="0 0 400 240"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g stroke="#b9cdc1" strokeWidth="1">
        <path d="M20 201h358M59 218h282M35 37h72m-54-9v24m285 116v34m-12-14h26" />
        <path d="M301 48h51v34" strokeDasharray="3 5" />
      </g>
      <path d="m58 135 119-89 153 53-115 100z" fill="#426f62" stroke="#234c44" strokeWidth="2" />
      <path
        d="m58 128 118-88 154 52v11l-116 99-156-61z"
        fill="#c7cfb7"
        stroke="#31574c"
        strokeWidth="2"
      />
      <path
        d="M57 127 174 39c25 1 45 11 65 21 31 5 60 15 91 31l-115 97c-23-13-47-24-74-31-26-12-57-21-84-30Z"
        fill="#fcfbec"
        stroke="#31574c"
        strokeWidth="2"
      />
      <path d="m141 157 98-97m-22 131 113-95m-114 100 111-94" stroke="#798a74" />
      <g stroke="#a0b4a0">
        <path d="m88 124 42 14m-32-22 49 16m-38-25 49 16m-36-25 48 16m-35-26 48 16m-35-26 44 15" />
        <path d="m194 150 64-57m-67 60 37 14m-6-7 44-40" />
      </g>
      <path d="m193 145 16-7 5-11 12 2 5-16 10 3 8-17 11-1" stroke="#b46a38" strokeWidth="2.8" />
      <path d="m249 170 62-73 7 6-63 72-10 6z" fill="#c69b5d" stroke="#365749" strokeWidth="1.6" />
      <path d="m249 170 6 5m55-76 4 3" stroke="#365749" />
    </svg>
  )
}

export default function AuthScreen({ route }: { route: AccountRoute }) {
  const { page, next, token } = route
  const [session, setSession] = useState<Session | null>(null)
  const [loadError, setLoadError] = useState(''),
    [retry, setRetry] = useState(0)
  const [email, setEmail] = useState(''),
    [name, setName] = useState(''),
    [password, setPassword] = useState(''),
    [confirmation, setConfirmation] = useState(''),
    [current, setCurrent] = useState('')
  const [remember, setRemember] = useState(false),
    [keep, setKeep] = useState(true)
  const [sent, setSent] = useState<'file' | 'smtp' | null>(null),
    [preview, setPreview] = useState(''),
    [resetDone, setResetDone] = useState(false)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const active = useRef<AbortController | null>(null),
    heading = useRef<HTMLHeadingElement>(null)
  const user = session?.user
  const hasLink = !!token && /^[a-zA-Z0-9_-]{43}$/.test(token)
  const needsLink = page === 'reset' || page === 'verify'
  const alreadySignedIn = !!user && (page === 'sign-in' || page === 'sign-up' || page === 'verify')
  let title = titles[page]
  if (sent) title = 'Check your email'
  else if (resetDone) title = 'Password updated'
  else if (alreadySignedIn) title = 'You’re signed in'
  else if (needsLink && !hasLink) title = 'Open your email link'

  useEffect(() => {
    document.title = `BLACKBOX · ${title}`
    heading.current?.focus({ preventScroll: true })
  }, [title])
  useEffect(() => {
    const ctl = new AbortController()
    setLoadError('')
    openWorkspace(ctl.signal)
      .then((data) => {
        if (!ctl.signal.aborted) setSession(data)
      })
      .catch((e) => {
        if (!ctl.signal.aborted) setLoadError(message(e))
      })
    return () => ctl.abort()
  }, [retry])
  useEffect(() => () => active.current?.abort(), [])

  async function perform(action: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return
    const ctl = new AbortController()
    active.current = ctl
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action(ctl.signal)
    } catch (e) {
      if (!ctl.signal.aborted) setError(message(e))
    } finally {
      active.current = null
      if (!ctl.signal.aborted) setBusy(false)
    }
  }
  async function sendLink(signal: AbortSignal) {
    const reply = await post<{ delivery: 'file' | 'smtp'; preview?: string }>(
      page === 'forgot' ? 'auth/forgot-password' : 'auth/register',
      { email },
      signal,
    )
    if (!signal.aborted) {
      setSent(reply.delivery)
      setPreview(reply.preview ?? '')
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if ((needsLink || page === 'account') && password !== confirmation) {
      setError('The passwords do not match.')
      return
    }
    void perform(async (signal) => {
      switch (page) {
        case 'sign-up':
        case 'forgot':
          await sendLink(signal)
          return
        case 'sign-in':
          await post('auth/login', { email, password, remember }, signal)
          if (!signal.aborted) finishAccountChange(next)
          return
        case 'verify':
          await post('auth/verify', { token, name, password, keep_notebook: keep }, signal)
          if (!signal.aborted) finishAccountChange(next)
          return
        case 'reset':
          await post('auth/reset-password', { token, password }, signal)
          if (!signal.aborted) {
            notifyAccountChange()
            setPassword('')
            setConfirmation('')
            setResetDone(true)
          }
          return
        case 'account':
          await post('auth/change-password', { current_password: current, password }, signal)
          if (!signal.aborted) {
            notifyAccountChange()
            setCurrent('')
            setPassword('')
            setConfirmation('')
            setNotice('Password changed. Your other sessions were signed out.')
          }
          return
      }
    })
  }
  function signOut(all: boolean) {
    void perform(async (signal) => {
      await post(all ? 'auth/logout-all' : 'auth/logout', undefined, signal)
      if (!signal.aborted) finishAccountChange('overview')
    })
  }

  const emailField = (
    <label className="auth-field">
      <span>Email address</span>
      <input
        type="email"
        name="email"
        required
        maxLength={254}
        autoComplete={page === 'sign-in' ? 'username' : 'email'}
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </label>
  )
  const newPasswords = (
    <>
      <PasswordField label="New password" fresh value={password} change={setPassword} />
      <PasswordField
        label="Confirm new password"
        fresh
        confirm
        value={confirmation}
        change={setConfirmation}
      />
    </>
  )
  const submitLabel =
    page === 'verify'
      ? 'Create account'
      : page === 'forgot'
        ? 'Send reset link'
        : page === 'reset'
          ? 'Reset password'
          : page === 'account'
            ? 'Update password'
            : page === 'sign-in'
              ? 'Sign in'
              : 'Send verification link'
  return (
    <div className="auth-shell">
      <a
        className="skip"
        href="#auth-main"
        onClick={(e) => {
          e.preventDefault()
          heading.current?.focus()
        }}
      >
        Skip to account form
      </a>
      <header className="auth-header">
        <a className="brand" href="#overview" aria-label="BLACKBOX home">
          <img src="/cube.svg" alt="" />
          BLACKBOX
        </a>
        <a href={`#${next}`}>
          <ArrowLeft size={15} /> Back to the studio
        </a>
      </header>
      <main className="auth-main" id="auth-main">
        <aside className="auth-cover">
          <div className="auth-edition">
            BLACKBOX <span>/</span> FIELD NOTES
          </div>
          <div>
            <div className="auth-folio">LEARNER EDITION</div>
            <h2>
              Your lab
              <br />
              <em>notebook.</em>
            </h2>
            <p>Keep the readings, predictions and discoveries you want to come back to.</p>
          </div>
          <NotebookDrawing />
          <div className="auth-cover-foot">
            <BookOpen size={15} /> Six experiments. One record.
          </div>
        </aside>
        <section className="auth-paper" aria-labelledby="auth-title">
          <div className="auth-kicker">
            Learning studio <span>/</span> Learner access
          </div>
          <h1 id="auth-title" tabIndex={-1} ref={heading}>
            {title}
          </h1>
          {!session ? (
            <>
              <p role="status">{loadError || 'Opening account services…'}</p>
              {loadError && (
                <button type="button" className="auth-link" onClick={() => setRetry((n) => n + 1)}>
                  Retry connection
                </button>
              )}
            </>
          ) : alreadySignedIn ? (
            <>
              <p>
                {user?.name}, you’re signed in as <strong>{user?.email}</strong>.
              </p>
              <a className="auth-primary" href={authHref('account', next)}>
                Manage account <ArrowRight size={16} />
              </a>
              <a className="auth-link" href={`#${next}`}>
                Return to the workbench
              </a>
            </>
          ) : resetDone ? (
            <>
              <p>Your old sessions have been signed out. Use your new password to open your notebook.</p>
              <a className="auth-primary" href={authHref('sign-in', next)}>
                Go to sign in <ArrowRight size={16} />
              </a>
            </>
          ) : needsLink && !hasLink ? (
            <>
              <p>
                This page needs the single-use link from your email. If you refreshed the page, open the
                message again or request another link.
              </p>
              <a
                className="auth-primary"
                href={authHref(page === 'verify' ? 'sign-up' : 'forgot', next)}
              >
                Request a new link <ArrowRight size={16} />
              </a>
            </>
          ) : page === 'account' && !user ? (
            <>
              <p>Sign in to manage your account. You can still use the workbench as a guest.</p>
              <a className="auth-primary" href={authHref('sign-in', next)}>
                Sign in <ArrowRight size={16} />
              </a>
            </>
          ) : sent ? (
            <>
              <p>
                If <strong>{email}</strong> is eligible, a{' '}
                {page === 'forgot' ? 'password reset' : 'verification'} link has been{' '}
                {sent === 'file' ? 'saved on this computer' : 'sent'}. It expires in{' '}
                {page === 'forgot' ? '30 minutes' : '24 hours'}.
              </p>
              {sent === 'file' && (
                <div className="auth-note">
                  <Mail size={17} />
                  <p>
                    <strong>Local preview — no inbox delivery</strong>
                    <br />
                    This server has no email service configured, so the message was written to{' '}
                    <code>data/mail/</code> instead of your inbox. Open the saved link below, or
                    configure SMTP in <code>.env</code> to receive these messages by email.
                  </p>
                </div>
              )}
              {preview && (
                <a className="auth-primary" href={preview}>
                  Open saved {page === 'forgot' ? 'reset' : 'verification'} link{' '}
                  <ArrowRight size={16} />
                </a>
              )}
              <div className="auth-inline">
                <button
                  type="button"
                  disabled={busy}
                  className="auth-link"
                  onClick={() => void perform(sendLink)}
                >
                  Resend link
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="auth-link"
                  onClick={() => {
                    setSent(null)
                    setPreview('')
                    setNotice('')
                    setError('')
                  }}
                >
                  Change address
                </button>
                <a className="auth-link" href={authHref('sign-in', next)}>
                  Back to sign in
                </a>
              </div>
            </>
          ) : (
            <>
              {page === 'account' && user ? (
                <div className="auth-identity">
                  <b>{user.name}</b>
                  <span>{user.email}</span>
                  <small>
                    <Check size={13} /> Verified email
                  </small>
                </div>
              ) : (
                <p className="auth-lead">
                  {page === 'sign-in'
                    ? 'Open your saved experiments on this device.'
                    : page === 'sign-up'
                      ? 'Begin with your email. You’ll choose a password after verifying it’s yours.'
                      : page === 'forgot'
                        ? 'Enter the email you use for BLACKBOX. We’ll send a single-use reset link.'
                        : page === 'verify'
                          ? 'Set a name and password to finish verifying your account.'
                          : 'Choose a new password for the account linked to this email.'}
                </p>
              )}
              <form onSubmit={submit} className="auth-form" aria-busy={busy}>
                <fieldset disabled={busy}>
                  {page === 'account' && (
                    <legend>
                      <KeyRound size={16} /> Change password
                    </legend>
                  )}
                  {(page === 'sign-in' || page === 'sign-up' || page === 'forgot') && emailField}
                  {page === 'sign-in' && (
                    <>
                      <PasswordField label="Password" value={password} change={setPassword} />
                      <div className="auth-form-row">
                        <label>
                          <input
                            type="checkbox"
                            checked={remember}
                            onChange={(e) => setRemember(e.target.checked)}
                          />
                          Remember me for 30 days
                        </label>
                        <a href={authHref('forgot', next)}>Forgot password?</a>
                      </div>
                    </>
                  )}
                  {page === 'verify' && (
                    <label className="auth-field">
                      <span>Your name</span>
                      <input
                        required
                        maxLength={60}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                  )}
                  {page === 'account' && (
                    <PasswordField label="Current password" value={current} change={setCurrent} />
                  )}
                  {(needsLink || page === 'account') && newPasswords}
                  {page === 'verify' && session.progress.total > 0 && (
                    <label className="auth-keep">
                      <input
                        type="checkbox"
                        checked={keep}
                        onChange={(e) => setKeep(e.target.checked)}
                      />
                      Keep this device’s {session.progress.total} saved guest{' '}
                      {session.progress.total === 1 ? 'trial' : 'trials'} in my account.
                    </label>
                  )}
                  <button className="auth-primary" type="submit" disabled={busy}>
                    {busy ? 'Please wait…' : submitLabel}
                    <ArrowRight size={16} />
                  </button>
                </fieldset>
              </form>
              {page === 'account' ? (
                <div className="auth-sessions">
                  <h2>Sessions</h2>
                  <p>Changing your password signs out your other devices.</p>
                  <div className="auth-inline">
                    <button
                      type="button"
                      disabled={busy}
                      className="auth-link"
                      onClick={() => signOut(false)}
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="auth-link"
                      onClick={() => signOut(true)}
                    >
                      Sign out on all devices
                    </button>
                  </div>
                </div>
              ) : page === 'sign-in' ? (
                <p className="auth-alternative">
                  New to BLACKBOX? <a href={authHref('sign-up', next)}>Create an account</a>
                </p>
              ) : page === 'sign-up' || page === 'forgot' ? (
                <p className="auth-alternative">
                  Already have a password? <a href={authHref('sign-in', next)}>Sign in</a>
                </p>
              ) : (
                <p className="auth-alternative">
                  <a href={authHref(page === 'verify' ? 'sign-up' : 'forgot', next)}>
                    Request a fresh email link
                  </a>
                </p>
              )}
            </>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="auth-success" role="status">
              {notice}
            </p>
          )}
        </section>
      </main>
      <footer className="auth-footer">
        BLACKBOX <span>Experiential learning studio</span>
      </footer>
    </div>
  )
}
