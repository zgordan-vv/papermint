// src/app/actions/auth.ts

'use server'

import { cookies } from 'next/headers'

export async function validateAppPassword(formData: FormData) {
  const password = formData.get('password')
  const correctPassword = process.env.APP_PASSWORD

  if (!correctPassword) {
    console.error('APP_PASSWORD is not set in environment variables')
    return { success: false, error: 'Auth system misconfigured' }
  }

  if (password === correctPassword) {
    const cookieStore = await cookies()
    // Cookie lasts for 30 days
    cookieStore.set('papermint_session', 'authenticated', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/'
    })
    return { success: true }
  }

  return { success: false, error: 'Incorrect passphrase' }
}
