// src/components/PasswordGate.tsx

'use client'

import { useState, useTransition } from 'react'
import { validateAppPassword } from '@/app/actions/auth'

export function PasswordGate() {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  async function handleSubmit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await validateAppPassword(formData)
      if (result.success) {
        // Simple reload to trigger layout re-render with newly set cookie
        globalThis.location.reload()
      } else if (result.error) {
        setError(result.error)
      }
    })
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-stone-950/40 backdrop-blur-3xl animate-in fade-in duration-500">
      <div className="w-full max-w-md p-10 bg-white rounded-[40px] shadow-2xl border border-stone-200 mx-6 animate-in slide-in-from-bottom-12 duration-700 delay-150">
        <div className="flex items-center gap-3 mb-10">
          <span className="w-12 h-1.5 bg-indigo-500 rounded-full"></span>
          <span className="text-[11px] font-black text-indigo-500 uppercase tracking-[0.25em] pt-0.5">Vault Access</span>
        </div>

        <h2 className="text-4xl font-serif font-black text-stone-900 mb-4 tracking-tight">PaperMint</h2>
        <p className="text-stone-400 font-medium mb-12 text-lg leading-relaxed italic">
          Everything starts with an idea — but access is reserved for the curious labs.
        </p>

        <form action={handleSubmit} className="space-y-6">
          <div className="relative group">
            <input
              type="password"
              name="password"
              placeholder="Enter the passphrase..."
              required
              className="w-full h-16 px-6 bg-stone-50 border-2 border-stone-100 rounded-2xl text-stone-900 placeholder:text-stone-300 focus:border-indigo-500 focus:bg-white transition-all outline-none font-medium"
              autoFocus
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 transition-opacity">
              <span className="text-xl">🔒</span>
            </div>
          </div>

          {error && (
            <p className="text-red-500 text-sm font-bold tracking-tight bg-red-50 p-4 rounded-xl animate-in shake-in">
              ⚠️ {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-16 bg-stone-900 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-indigo-600 transition-all active:scale-[0.98] disabled:opacity-50 disabled:grayscale"
          >
            {isPending ? 'Unlocking...' : 'Unlock Laboratory ⚡'}
          </button>
        </form>

        <p className="text-center mt-12 text-[10px] font-bold text-stone-300 uppercase tracking-widest">
          Proprietary Research Environment
        </p>
      </div>
    </div>
  )
}
