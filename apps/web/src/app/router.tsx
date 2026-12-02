import { createBrowserRouter, Navigate } from 'react-router-dom'
import { NotFoundPage, RouteErrorBoundary } from '@/components/feedback/route-error-boundary'
import { AppShell } from '@/components/layout/app-shell'
import { AlertDetailPage, AlertsListPage } from '@/features/alerts/alerts-routes'
import { ExperimentDetailPage, ExperimentsListPage } from '@/features/experiments/experiments-routes'
import { OverviewPage } from '@/features/overview/overview-page'
import { RouteShellPage } from '@/features/placeholders/route-shell-page'
import { NewRunPage, RunDetailPage, RunsListPage } from '@/features/runs/runs-routes'
import { SampleDetailLayout, SamplesListPage, SampleTabShell } from '@/features/samples/samples-routes'

export const appRoutes = [
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: 'overview', element: <OverviewPage /> },
      { path: 'runs', element: <RunsListPage /> },
      { path: 'runs/new', element: <NewRunPage /> },
      { path: 'runs/:runId', element: <RunDetailPage /> },
      { path: 'samples', element: <SamplesListPage /> },
      {
        path: 'samples/:sampleId',
        element: <SampleDetailLayout />,
        children: [
          { index: true, element: <SampleTabShell tabName="Summary" /> },
          { path: 'taxonomy', element: <SampleTabShell tabName="Taxonomy" /> },
          { path: 'amr', element: <SampleTabShell tabName="AMR Findings" /> },
          { path: 'variants', element: <SampleTabShell tabName="Variants" /> },
          { path: 'provenance', element: <SampleTabShell tabName="Provenance" /> },
        ],
      },
      {
        path: 'amr',
        element: (
          <RouteShellPage
            title="AMR Analysis"
            description="Cross-sample antimicrobial resistance sequence evidence and reference alignments."
            plannedPrompt="Prompt 04"
            boundaryNote="Detection of an AMR-associated sequence is not proof of expressed phenotypic resistance."
          />
        ),
      },
      {
        path: 'strains',
        element: (
          <RouteShellPage
            title="Strain Analysis"
            description="Variant observations and long-read strain phasing."
            plannedPrompt="Prompt 05 / 14"
            boundaryNote="Strain reconstruction requires de novo assembly input (Strainy) and is not configured in this MVP shell."
          />
        ),
      },
      { path: 'alerts', element: <AlertsListPage /> },
      { path: 'alerts/:alertId', element: <AlertDetailPage /> },
      { path: 'experiments', element: <ExperimentsListPage /> },
      { path: 'experiments/:experimentId', element: <ExperimentDetailPage /> },
      {
        path: 'references',
        element: (
          <RouteShellPage
            title="Reference Databases & Tools"
            description="Inspect configured bioinformatics tool versions, reference releases, and checksums."
            plannedPrompt="Prompt 06"
            boundaryNote="Large reference databases are never downloaded automatically."
          />
        ),
      },
      {
        path: 'settings',
        element: (
          <RouteShellPage
            title="Settings"
            description="Configure local data root, worker concurrency, replay defaults, and display density."
            plannedPrompt="Prompt 06"
            boundaryNote="All paths remain confined to the configured local data root."
          />
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
