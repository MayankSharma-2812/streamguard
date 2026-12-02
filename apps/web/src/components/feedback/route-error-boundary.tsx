import { ArrowLeft } from 'lucide-react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { ErrorState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'

export function RouteErrorBoundary() {
  const error = useRouteError()
  let message = 'An unexpected error occurred while rendering this view.'
  if (isRouteErrorResponse(error)) {
    message = `${error.status} ${error.statusText}`
  } else if (error instanceof Error) {
    message = error.message
  }

  return (
    <PageContainer
      title="Route Error"
      description="The requested console view encountered an unexpected rendering error."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Error' }]}
    >
      <ErrorState
        title="View rendering error"
        message={message}
        onRetry={() => window.location.reload()}
      />
      <Link
        to="/overview"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Return to Overview</span>
      </Link>
    </PageContainer>
  )
}

export function NotFoundPage() {
  return (
    <PageContainer
      title="Page Not Found"
      description="The requested route does not exist in StreamGuard."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Not Found' }]}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <p className="text-sm text-muted-foreground">
          Check the URL or return to the Overview console.
        </p>
        <Link
          to="/overview"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Go to Overview</span>
        </Link>
      </div>
    </PageContainer>
  )
}
