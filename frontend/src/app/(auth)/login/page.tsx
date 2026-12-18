import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/auth/login-form'
import { getI18n } from '@/i18n/server'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.meta.login }
}

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** `returnUrl` is passed on as-is; the Server Action only follows it when it is safe. */
export default async function LoginPage({ searchParams }: Readonly<LoginPageProps>) {
  const [params, { t }] = await Promise.all([searchParams, getI18n()])
  const returnUrl = firstParam(params.returnUrl)
  const registerHref = returnUrl ? `/register?returnUrl=${encodeURIComponent(returnUrl)}` : '/register'

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.auth.loginTitle}</h1>
      <LoginForm returnUrl={returnUrl} />
      <p className="text-sm text-muted-foreground">
        {t.auth.newHere}{' '}
        <Link href={registerHref} className="font-medium text-foreground underline">
          {t.auth.createAccount}
        </Link>
      </p>
    </section>
  )
}
