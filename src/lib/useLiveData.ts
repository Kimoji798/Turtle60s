import { useCallback, useEffect, useRef, useState } from 'react'

const LIVE_CACHE_TTL_MS = 45_000
const LIVE_REFRESH_INTERVAL_MS = 60_000

interface LiveCacheEntry {
  data: unknown
  refreshedAt: string
  fetchedAt: number
}

const liveCache = new Map<string, LiveCacheEntry>()

export interface LiveDataState<T> {
  data: T
  refreshing: boolean
  error: boolean
  refreshedAt: string | null
  refresh: () => void
}

export function useLiveData<T>({
  initial,
  initialRefreshedAt,
  cacheKey,
  load,
  enabled = true,
}: {
  initial: T
  initialRefreshedAt?: string | null
  cacheKey: string
  load: () => Promise<T>
  enabled?: boolean
}): LiveDataState<T> {
  const cached = cacheKey ? liveCache.get(cacheKey) : undefined
  const [data, setData] = useState<T>(() =>
    cached ? (cached.data as T) : initial,
  )
  const [refreshedAt, setRefreshedAt] = useState<string | null>(
    () => cached?.refreshedAt ?? initialRefreshedAt ?? null,
  )
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(false)
  const loadRef = useRef(load)
  const initialRef = useRef(initial)
  const initialRefreshedAtRef = useRef(initialRefreshedAt)
  const requestRef = useRef(0)
  const inFlightRef = useRef(false)
  const lastFetchRef = useRef(0)

  loadRef.current = load
  initialRef.current = initial
  initialRefreshedAtRef.current = initialRefreshedAt

  const refresh = useCallback(async () => {
    if (!enabled || !cacheKey || inFlightRef.current) return

    const requestId = requestRef.current + 1
    requestRef.current = requestId
    inFlightRef.current = true
    lastFetchRef.current = Date.now()
    setRefreshing(true)
    setError(false)

    try {
      const next = await loadRef.current()
      if (requestRef.current !== requestId) return
      const stampedAt = new Date().toISOString()
      liveCache.set(cacheKey, {
        data: next,
        refreshedAt: stampedAt,
        fetchedAt: Date.now(),
      })
      setData(next)
      setRefreshedAt(stampedAt)
    } catch {
      if (requestRef.current !== requestId) return
      setError(true)
    } finally {
      if (requestRef.current === requestId) {
        inFlightRef.current = false
        setRefreshing(false)
      }
    }
  }, [cacheKey, enabled])

  useEffect(() => {
    if (!enabled || !cacheKey) {
      setData(initialRef.current)
      setRefreshedAt(initialRefreshedAtRef.current ?? null)
      setError(false)
      setRefreshing(false)
      return
    }

    const latest = liveCache.get(cacheKey)
    if (latest) {
      setData(latest.data as T)
      setRefreshedAt(latest.refreshedAt)
      setError(false)
      setRefreshing(false)
    } else {
      setData(initialRef.current)
      setRefreshedAt(initialRefreshedAtRef.current ?? null)
      setError(false)
      setRefreshing(false)
    }

    if (!latest || Date.now() - latest.fetchedAt >= LIVE_CACHE_TTL_MS) {
      void refresh()
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, LIVE_REFRESH_INTERVAL_MS)

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastFetchRef.current >= LIVE_REFRESH_INTERVAL_MS
      ) {
        void refresh()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
      requestRef.current += 1
      inFlightRef.current = false
    }
  }, [cacheKey, enabled, refresh])

  return {
    data,
    refreshing,
    error,
    refreshedAt,
    refresh: () => {
      void refresh()
    },
  }
}
