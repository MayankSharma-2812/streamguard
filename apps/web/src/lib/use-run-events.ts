import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL, type ApiEventEnvelope, EventEnvelopeSchema } from '@/lib/api-client'
import { useShellStore } from '@/stores/shell-store'

export type SseConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'

export function useRunEventsStream(runId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  const queryClient = useQueryClient()
  const [connectionState, setConnectionState] = useState<SseConnectionState>('idle')
  const [recentEvents, setRecentEvents] = useState<ApiEventEnvelope[]>([])
  const [sequenceGapDetected, setSequenceGapDetected] = useState(false)

  const seenIdsRef = useRef<Set<string>>(new Set())
  const lastSeqRef = useRef<number>(0)

  useEffect(() => {
    if (demoMode || !runId || typeof EventSource === 'undefined') {
      setConnectionState('idle')
      return
    }

    let closed = false
    let source: EventSource | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let attempt = 0

    const invalidateRunState = () => {
      void queryClient.invalidateQueries({ queryKey: ['runs', runId] })
      void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'batches'] })
      void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'qc'] })
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      void queryClient.invalidateQueries({ queryKey: ['samples'] })
    }

    const connect = () => {
      if (closed) return
      setConnectionState(attempt === 0 ? 'connecting' : 'reconnecting')
      const cursor = lastSeqRef.current > 0 ? `?after_sequence=${lastSeqRef.current}` : ''
      source = new EventSource(`${API_BASE_URL}/api/v1/runs/${runId}/events${cursor}`)

      source.onopen = () => {
        if (closed) return
        const wasReconnect = attempt > 0
        attempt = 0
        setConnectionState('connected')
        if (wasReconnect) {
          invalidateRunState()
        }
      }

      const handleEvent = (raw: MessageEvent<string>) => {
        if (closed) return
        try {
          const parsed = EventEnvelopeSchema.safeParse(JSON.parse(raw.data))
          if (!parsed.success) return
          const ev = parsed.data
          if (seenIdsRef.current.has(ev.event_id)) return
          seenIdsRef.current.add(ev.event_id)

          if (lastSeqRef.current > 0 && ev.sequence > lastSeqRef.current + 1) {
            setSequenceGapDetected(true)
          }
          if (ev.sequence > lastSeqRef.current) {
            lastSeqRef.current = ev.sequence
          }

          setRecentEvents((prev) => [ev, ...prev].slice(0, 25))
          invalidateRunState()
        } catch {
          // Ignore malformed heartbeat or non-JSON SSE frames
        }
      }

      const eventTypes = [
        'run.started',
        'run.completed',
        'run.failed',
        'run.cancelled',
        'batch.ready',
        'stage.completed',
        'stage.failed',
        'alert.created',
        'alert.updated',
        'alert.acknowledged',
      ]
      for (const t of eventTypes) {
        source.addEventListener(t, handleEvent as EventListener)
      }
      source.onmessage = handleEvent

      source.onerror = () => {
        if (closed) return
        source?.close()
        attempt += 1
        setConnectionState(attempt >= 4 ? 'error' : 'reconnecting')
        const delayMs = Math.min(1000 * 2 ** (attempt - 1), 15_000)
        reconnectTimer = setTimeout(connect, delayMs)
      }
    }

    connect()

    return () => {
      closed = true
      source?.close()
      if (reconnectTimer) clearTimeout(reconnectTimer)
    }
  }, [demoMode, queryClient, runId])

  return { connectionState, recentEvents, sequenceGapDetected }
}
