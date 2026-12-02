import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { OverviewPage } from '@/features/overview/overview-page'
import { RouteShellPage } from '@/features/placeholders/route-shell-page'

export const appRoutes = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: 'overview', element: <OverviewPage /> },
      {
        path: 'runs/*',
        element: (
          <RouteShellPage
            title="Live Runs"
            description="Monitor active and historical sequencing runs, batch queues, and replay status."
            plannedPrompt="Prompt 03"
            boundaryNote="FASTQ replay runs are always labeled SIMULATED REPLAY and never mimic a live Nanopore device."
          />
        ),
      },
      {
        path: 'samples/*',
        element: (
          <RouteShellPage
            title="Samples"
            description="Inspect sample metadata, taxonomic profiles, AMR findings, and provenance."
            plannedPrompt="Prompt 04"
            boundaryNote="Sample-level co-occurrence of an organism and an AMR gene does not prove host-gene linkage."
          />
        ),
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
      {
        path: 'alerts/*',
        element: (
          <RouteShellPage
            title="Alerts & Evidence"
            description="Inspect evidence states, policy thresholds, and operational acknowledgements."
            plannedPrompt="Prompt 05"
            boundaryNote="Evidence state (observed/candidate/supported/validated) is strictly separate from operational severity and acknowledgement."
          />
        ),
      },
      {
        path: 'experiments/*',
        element: (
          <RouteShellPage
            title="Experiments & Benchmarking"
            description="Compare incremental replay checkpoints against full-run baselines."
            plannedPrompt="Prompt 06"
            boundaryNote="Accuracy and false-alert metrics are shown only when labeled validation ground truth exists."
          />
        ),
      },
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
    ],
  },
]

export const router = createBrowserRouter(appRoutes)
