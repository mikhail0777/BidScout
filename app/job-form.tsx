'use client'
import { useState } from 'react'
import { TriangleAlert, ArrowRight } from 'lucide-react'
export function JobForm({ children }: { children: React.ReactNode }) {
  const [error, show] = useState(''),
    [busy, set] = useState(false)
  return (
    <form
      method="post"
      action="/job-action"
      encType="multipart/form-data"
      className="ac-stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        const body = new FormData(e.currentTarget)
        set(true)
        show('')
        try {
          const r = await fetch('/job-action', { method: 'POST', body })
          const url = new URL(r.url)
          const problem = url.searchParams.get('error')
          if (problem) show(problem)
          else if (r.ok && r.redirected && url.pathname === '/my-posts') {
            location.assign(url)
            return
          } else show('Cannot save. Check your session and whether this draft changed, then try again.')
        } catch {
          show('Connection interrupted. Check My posts before retrying.')
        }
        set(false)
      }}
    >
      {children}
      <div className="jb-footer">
        {error && (
          <div className="ac-note ac-error" role="alert">
            <TriangleAlert />
            {error}
          </div>
        )}
        <button disabled={busy} className="primary">
          {busy ? 'Preparing preview…' : 'Save and preview'}
          <ArrowRight />
        </button>
      </div>
    </form>
  )
}
