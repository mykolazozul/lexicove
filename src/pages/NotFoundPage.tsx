import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Compass } from '../components/icons'
import { Card } from '../components/ui'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-[calc(100dvh-14rem)] place-items-center">
      <Card glow className="flex w-full max-w-lg flex-col items-center gap-3 text-center">
        <span className="bg-gradient-accent grid size-16 place-items-center rounded-full text-on-accent shadow-[var(--shadow-accent)]">
          <Compass className="size-8" strokeWidth={1.8} />
        </span>
        <p className="text-gradient font-display text-5xl font-bold tracking-tight" aria-hidden="true">
          404
        </p>
        <h2 className="font-display text-2xl font-semibold">{t('notFound.title')}</h2>
        <p className="text-muted">{t('notFound.text')}</p>
        <Link to="/" className="btn btn-primary mt-3">
          {t('common.backHome')}
        </Link>
      </Card>
    </div>
  )
}
