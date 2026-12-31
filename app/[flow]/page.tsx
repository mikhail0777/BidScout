import { notFound, redirect } from 'next/navigation'
import { MailCheck, KeyRound, UsersRound, Compass } from 'lucide-react'
import { session, destination } from '../../lib/accounts'
import { Frame, Notice, Action, Profile } from '../workspace'
export const metadata = { title: 'Account · BidScout', robots: { index: false } }
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ flow: string }>
  searchParams: Promise<Record<string, string>>
}) {
  const { flow } = await params
  const q = await searchParams
  if (flow === 'onboarding') return <Profile view={flow} q={q} />
  if (!['login', 'signup', 'reset', 'confirm', 'join'].includes(flow)) notFound()
  const login = flow === 'login',
    signup = flow === 'signup',
    reset = flow === 'reset',
    confirm = flow === 'confirm',
    join = flow === 'join',
    recovery = confirm && q.type === 'recovery'
  const next = destination(q.next)
  const carry = next ? '?next=' + encodeURIComponent(next) : ''
  const user = join ? await session() : null
  if (join && !user) redirect('/login?next=' + encodeURIComponent('/join?code=' + q.code))
  const Icon = join ? UsersRound : reset || recovery ? KeyRound : confirm ? MailCheck : Compass
  const title = join
    ? 'Join your team'
    : signup
      ? 'Create your account'
      : login
        ? 'Welcome back'
        : reset
          ? 'Reset your password'
          : recovery
            ? 'Choose a new password'
            : 'Verify your email'
  const button = join
    ? 'Accept invitation'
    : signup
      ? 'Create account'
      : login
        ? 'Sign in'
        : reset
          ? 'Send reset link'
          : recovery
            ? 'Update password'
            : 'Verify and continue'
  return (
    <Frame>
      <section className="ac-card ac-auth">
        <div className="ac-badge">
          <Icon />
        </div>
        <h1>{title}</h1>
        <p>
          {join
            ? 'Accept as ' + user?.email + '. Use the address your team invited.'
            : reset
              ? 'Enter your account email to get a one-time link.'
              : confirm
                ? 'Complete this step to continue securely.'
                : signup
                  ? 'Start with your trade and where you work.'
                  : next
                    ? 'Sign in to continue where you left off.'
                    : 'Manage your business profile and team.'}
        </p>
        <Notice code={q.notice} />
        <form action="/account" method="post">
          <input type="hidden" name="next" value={next} />
          {join ? (
            <input type="hidden" name="code" value={q.code} />
          ) : confirm ? (
            <>
              <input type="hidden" name="token" value={q.token} />
              <input type="hidden" name="type" value={q.type} />
            </>
          ) : (
            <label>
              Email address
              <input type="email" autoComplete="email" name="email" required maxLength={254} />
            </label>
          )}
          {((!join && !confirm && !reset) || recovery) && (
            <label>
              {recovery ? 'New password' : 'Password'}
              <input
                type="password"
                name="password"
                required
                autoComplete={login ? 'current-password' : 'new-password'}
                minLength={12}
                maxLength={72}
              />
              {!login && <small>At least 12 characters, up to 72 bytes.</small>}
            </label>
          )}
          {login && <a href={'/reset' + carry}>Forgot password?</a>}
          <button className="primary" name="action" value={flow}>
            {button}
          </button>
        </form>
        {join ? (
          <Action action="logout" label="Sign out" />
        ) : (
          <a href={(login ? '/signup' : '/login') + carry}>
            {login ? 'Create an account' : 'Back to sign in'}
          </a>
        )}
      </section>
    </Frame>
  )
}
