import type { ReactNode } from 'react'
import { Breadcrumbs, type BreadcrumbItem } from '@/components/layout/breadcrumbs'

interface PageContainerProps {
  title: string
  description: string
  breadcrumbs?: BreadcrumbItem[]
  actions?: ReactNode
  children: ReactNode
}

export function PageContainer({
  title,
  description,
  breadcrumbs,
  actions,
  children,
}: PageContainerProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <div className="mb-5 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  )
}
