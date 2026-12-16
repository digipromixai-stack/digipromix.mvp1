import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { PageSpinner } from '../../components/ui/Spinner'

const schema = z.object({
  password: z.string().min(8, 'Must be at least 8 characters'),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] })
type FormData = z.infer<typeof schema>

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [linkError, setLinkError] = useState('')
  const [checkingSession, setCheckingSession] = useState(true)
  const [hasSession, setHasSession] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  useEffect(() => {
    let cancelled = false

    const searchParams = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const urlError =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error')

    if (urlError) {
      setLinkError(urlError)
      setCheckingSession(false)
      return
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
        setHasSession(true)
        setCheckingSession(false)
      }
    })

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return
      if (session) {
        setHasSession(true)
        setCheckingSession(false)
        return
      }
      // Allow brief time for PKCE code exchange or hash token processing
      const hasAuthParams =
        searchParams.has('code') ||
        hashParams.has('access_token') ||
        hashParams.has('type')
      if (!hasAuthParams) {
        setCheckingSession(false)
      } else {
        setTimeout(async () => {
          if (cancelled) return
          const { data: { session: finalSession } } = await supabase.auth.getSession()
          if (cancelled) return
          setHasSession(!!finalSession)
          setCheckingSession(false)
        }, 2500)
      }
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [])

  async function onSubmit(data: FormData) {
    setError('')
    const { error } = await supabase.auth.updateUser({ password: data.password })
    if (error) setError(error.message)
    else navigate('/opportunities', { replace: true })
  }

  if (checkingSession) {
    return <PageSpinner />
  }

  if (linkError || !hasSession) {
    return (
      <AuthLayout title="Reset link invalid or expired" subtitle="Please request a new password reset link">
        <p className="text-sm text-gray-600 text-center">
          {linkError || 'Your password reset session is missing or has expired.'}
        </p>
        <Link
          to="/forgot-password"
          className="block text-center text-sm font-semibold text-blue-600 hover:underline mt-4"
        >
          Request a new reset link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Set new password" subtitle="Choose a strong password">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="New password"
          type="password"
          id="password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          id="confirm"
          placeholder="Repeat password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  )
}
