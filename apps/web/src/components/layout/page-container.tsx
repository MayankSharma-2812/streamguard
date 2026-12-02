import type { ReactNode } from 'react'
import type { BreadcrumbItem } from '@/components/layout/breadcrumbs'
import { PageHeader } from '@/components/layout/page-header'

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
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={actions}
      />
      <div className="space-y-5">{children}</div>
    </div>
  )
}
