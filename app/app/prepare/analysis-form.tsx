'use client'
import { useState, type ReactNode } from 'react'

export default function AnalysisForm({
  attempt,
  children,
}: {
  attempt: number
  children: ReactNode
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  return (
    <form
      method="post"
      action="/prepare"
      className="bm-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        setError(false)
        if (pending) {
          data.set('action', 'cancel')
          data.set('attempt', String(attempt))
        }
        setPending(true)
        try {
          const response = await fetch('/prepare', { method: 'POST', body: data })
          if (!response.ok || !response.redirected) throw Error()
          location.assign(response.url)
        } catch {
          setError(true)
          setPending(false)
        }
      }}
    >
      {children}
      {pending && <span role="status">Checking excerpts locally…</span>}
      {error && <span role="alert">Check your connection and reload to see analysis status.</span>}
      <button formNoValidate={pending}>
        {pending ? 'Cancel analysis' : attempt === 1 ? 'Analyze locally' : 'Retry analysis'}
      </button>
    </form>
  )
}
