import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LogIn, UserPlus } from './icons'
import { Card } from './ui'

/**
 * Shown in place of features that need an account, the same everywhere: what the section is for,
 * a button to create a free account (straight to signing up) and one to sign in.
 */
export function GuestNotice({ title, text }: { title: string; text: string }) {
  const { t } = useTranslation()
  return (
    <Card glow className="mx-auto mt-4 flex max-w-xl flex-col items-center gap-3 py-10 text-center">
      <UserPlus className="size-10 text-accent" strokeWidth={1.8} />
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="max-w-sm text-muted">{text}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Link to="/welcome?mode=signup" className="btn btn-primary">
          <UserPlus className="size-4" />
          {t('profile.createAccount')}
        </Link>
        <Link to="/welcome" className="btn btn-secondary">
          <LogIn className="size-4" />
          {t('guestGate.signIn')}
        </Link>
      </div>
      <p className="text-xs text-subtle">{t('guestGate.free')}</p>
    </Card>
  )
}
