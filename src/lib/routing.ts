import { useEffect, useState } from 'react'
import type { NewsChannelKey } from './news'
import { isNewsChannelKey } from './news'

export type AppPage = 'today' | 'news' | 'light' | 'life' | 'more'
export type NewsSection = NewsChannelKey

export interface AppRoute {
  page: AppPage
  newsSection: NewsSection | null
}

function parseHash(hash: string): AppRoute {
  const path = hash.replace(/^#/, '').split('?')[0]
  const segments = path.split('/').filter(Boolean)

  if (segments[0] === 'news') {
    const section = segments[1]
    return {
      page: 'news',
      newsSection: isNewsChannelKey(section) ? section : 'domestic',
    }
  }

  if (segments[0] === 'light') return { page: 'light', newsSection: null }
  if (segments[0] === 'life') return { page: 'life', newsSection: null }
  if (segments[0] === 'more') return { page: 'more', newsSection: null }

  return { page: 'today', newsSection: null }
}

export function readRoute(): AppRoute {
  return parseHash(window.location.hash)
}

export function useHashRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => readRoute())

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/today')
    }

    const handleHashChange = () => setRoute(readRoute())

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return route
}
