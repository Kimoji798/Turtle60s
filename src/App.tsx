import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArchiveSheet,
  InstallSheet,
} from './components/Sheets'
import { BottomNav } from './components/BottomNav'
import { IssueNotice } from './components/IssueHeader'
import { ErrorScreen, LoadingScreen } from './components/Screens'
import { TopBar } from './components/TopBar'
import {
  loadArchiveIndex,
  loadArchiveIssue,
  loadLatestIssue,
  loadLightPools,
  cacheIssue,
  readCachedIssue,
} from './lib/data'
import { dateLabel, hourInShanghai, todayInShanghai } from './lib/dates'
import { buildCopyText } from './lib/format'
import { applyTheme, getTheme } from './lib/theme'
import { useHashRoute } from './lib/routing'
import { LifePage } from './pages/LifePage'
import { LightPage } from './pages/LightPage'
import { MorePage } from './pages/MorePage'
import { NewsPage } from './pages/NewsPage'
import { TodayPage } from './pages/TodayPage'
import type { Theme } from './lib/theme'
import type { ArchiveEntry, ArchiveIndex, Issue } from './types'

type Sheet = 'archive' | 'install' | null

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type StandaloneNavigator = Navigator & { standalone?: boolean }

function detectStandalone(): boolean {
  const navigatorWithStandalone = window.navigator as StandaloneNavigator
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true
  )
}

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.left = '-9999px'
  area.style.top = '0'
  document.body.appendChild(area)
  area.focus()
  area.select()

  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }

  area.remove()
  return copied
}

export default function App() {
  const initialIssue = readCachedIssue()
  const [latest, setLatest] = useState<Issue | null>(initialIssue)
  const [today, setToday] = useState(() => todayInShanghai())
  const [initialLoading, setInitialLoading] = useState(!initialIssue)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [viewDate, setViewDate] = useState<string | null>(null)
  const [archiveIssue, setArchiveIssue] = useState<Issue | null>(null)
  const [archiveIndex, setArchiveIndex] = useState<ArchiveIndex | null>(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archivePendingDate, setArchivePendingDate] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [archivePreservePage, setArchivePreservePage] = useState(false)
  const [toast, setToast] = useState('')
  const [standalone, setStandalone] = useState(detectStandalone)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const route = useHashRoute()
  const [theme, setTheme] = useState<Theme>(() => getTheme())

  const latestRef = useRef<Issue | null>(initialIssue)
  const viewDateRef = useRef<string | null>(null)
  const lastFetchAtRef = useRef(0)
  const toastTimerRef = useRef<number | null>(null)
  const archiveRequestRef = useRef(0)

  useEffect(() => {
    latestRef.current = latest
  }, [latest])

  useEffect(() => {
    viewDateRef.current = viewDate
  }, [viewDate])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast('')
      toastTimerRef.current = null
    }, 2600)
  }, [])

  const refreshLatest = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true)
      lastFetchAtRef.current = Date.now()

      try {
        const issue = await loadLatestIssue()
        const previous = latestRef.current

        latestRef.current = issue
        cacheIssue(issue)
        setLatest(issue)
        void loadLightPools(issue.date).catch(() => undefined)
        setToday(todayInShanghai())
        setError('')

        if (manual) {
          const currentDay = todayInShanghai()
          if (issue.date !== currentDay) {
            showToast('今天的 60s 还没更新')
          } else if (previous?.date === issue.date) {
            showToast('已经是最新一期')
          } else {
            showToast('已更新为最新一期')
          }
        }
      } catch {
        if (manual) {
          showToast(latestRef.current ? '暂时连不上，稍后再试' : '暂时连不上数据源')
        }
        if (!latestRef.current) {
          setError('网络或数据源暂时不稳定，请稍后再试。')
        }
      } finally {
        setInitialLoading(false)
        if (manual) setRefreshing(false)
      }
    },
    [showToast],
  )

  useEffect(() => {
    void refreshLatest(false)
  }, [refreshLatest])

  useEffect(() => {
    void loadLightPools().catch(() => undefined)
  }, [])

  // The page itself also keeps an eye on the source after 7:00, so an open
  // PWA updates even if a push was missed or the phone was already unlocked.
  useEffect(() => {
    const maybeRefresh = () => {
      if (document.visibilityState !== 'visible') return
      if (viewDateRef.current !== null) return
      if (latestRef.current?.date === todayInShanghai()) return
      if (Date.now() - lastFetchAtRef.current < 5 * 60 * 1000) return

      const hour = hourInShanghai()
      if (hour < 5 || hour >= 14) return

      void refreshLatest(false)
    }

    const interval = window.setInterval(maybeRefresh, 60_000)
    document.addEventListener('visibilitychange', maybeRefresh)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', maybeRefresh)
    }
  }, [refreshLatest])

  useEffect(() => {
    const handlePrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const handleInstalled = () => {
      setStandalone(true)
      setInstallPrompt(null)
      showToast('已添加到主屏幕')
    }

    window.addEventListener('beforeinstallprompt', handlePrompt)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [showToast])

  const isArchive =
    viewDate !== null && archiveIssue !== null && archiveIssue.date === viewDate
  const displayedIssue = isArchive && archiveIssue ? archiveIssue : latest

  const pageLabel =
    route.page === 'news'
      ? '资讯'
      : route.page === 'light'
        ? '轻松'
        : route.page === 'life'
          ? '生活'
          : route.page === 'more'
            ? '更多'
            : null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.page, route.newsSection, route.lifeSection])

  useEffect(() => {
    if (!displayedIssue) return
    document.title = pageLabel
      ? `${pageLabel} · ${dateLabel(displayedIssue.date)} · Turtle60s`
      : `${dateLabel(displayedIssue.date)} · Turtle60s`
  }, [displayedIssue, pageLabel])

  const archiveEntries = useMemo<ArchiveEntry[]>(() => {
    const entries = archiveIndex?.issues ?? []
    if (!latest || entries.some((entry) => entry.date === latest.date)) {
      return [...entries].sort((a, b) => b.date.localeCompare(a.date))
    }

    return [
      {
        date: latest.date,
        weekday: latest.weekday,
        generatedAt: latest.generatedAt,
      },
      ...entries,
    ].sort((a, b) => b.date.localeCompare(a.date))
  }, [archiveIndex, latest])

  const ensureArchiveIndex = useCallback(async () => {
    if (archiveIndex) return
    setArchiveLoading(true)

    try {
      setArchiveIndex(await loadArchiveIndex())
    } catch {
      showToast('往期索引暂时没拿到')
    } finally {
      setArchiveLoading(false)
    }
  }, [archiveIndex, showToast])

  useEffect(() => {
    if (route.page === 'more') {
      void ensureArchiveIndex()
    }
  }, [ensureArchiveIndex, route.page])

  const openArchive = useCallback(
    (preservePage = false) => {
      setArchivePreservePage(preservePage)
      setSheet('archive')
      void ensureArchiveIndex()
    },
    [ensureArchiveIndex],
  )

  const closeSheet = useCallback(() => {
    archiveRequestRef.current += 1
    setArchivePendingDate(null)
    setSheet(null)
  }, [])

  const backToLatest = useCallback(() => {
    viewDateRef.current = null
    setViewDate(null)
    closeSheet()
  }, [closeSheet])

  const selectArchive = useCallback(
    async (date: string) => {
      if (latestRef.current?.date === date) {
        viewDateRef.current = null
        setViewDate(null)
        setSheet(null)
        if (!archivePreservePage) {
          window.location.hash = '#/today'
        }
        return
      }

      const requestId = archiveRequestRef.current + 1
      archiveRequestRef.current = requestId
      setArchivePendingDate(date)

      try {
        const issue =
          archiveIssue?.date === date ? archiveIssue : await loadArchiveIssue(date)
        if (archiveRequestRef.current !== requestId) return
        setArchiveIssue(issue)
        viewDateRef.current = date
        setViewDate(date)
        setSheet(null)
        if (!archivePreservePage) {
          window.location.hash = '#/today'
        }
      } catch {
        if (archiveRequestRef.current === requestId) {
          showToast(`${dateLabel(date)} 这一期暂时打不开`)
        }
      } finally {
        if (archiveRequestRef.current === requestId) {
          setArchivePendingDate(null)
        }
      }
    },
    [archiveIssue, archivePreservePage, showToast],
  )

  const handleCopy = useCallback(async () => {
    if (!displayedIssue) return
    const text = buildCopyText(displayedIssue)

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else if (!fallbackCopy(text)) {
        throw new Error('copy failed')
      }
      showToast('已复制本期文字')
    } catch {
      if (fallbackCopy(text)) {
        showToast('已复制本期文字')
      } else {
        showToast('复制失败，请手动选择文字')
      }
    }
  }, [displayedIssue, showToast])

  const handleInstall = useCallback(async () => {
    if (!installPrompt) {
      setSheet('install')
      return
    }

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      setInstallPrompt(null)
      if (choice.outcome !== 'accepted') {
        setSheet('install')
      }
    } catch {
      setSheet('install')
    }
  }, [installPrompt])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  const sheetOpen = sheet !== null

  useEffect(() => {
    if (!sheetOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSheet()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeSheet, sheetOpen])

  return (
    <div className="app-shell">
      <div className={`page ${displayedIssue ? 'page-with-nav' : ''}`}>
        {initialLoading && !displayedIssue ? (
          <LoadingScreen />
        ) : error && !displayedIssue ? (
          <ErrorScreen
            message={error}
            onRetry={() => void refreshLatest(true)}
            retrying={refreshing}
          />
        ) : displayedIssue ? (
          <>
            <TopBar
              theme={theme}
              viewingArchive={isArchive}
              onToggleTheme={toggleTheme}
              onBackToLatest={backToLatest}
              onOpenArchive={() => openArchive(true)}
            />

            <IssueNotice
              isArchive={isArchive}
              issueDate={displayedIssue.date}
              onBackToLatest={backToLatest}
            />

            {route.page === 'today' ? (
              <TodayPage
                issue={displayedIssue}
                today={today}
                isArchive={isArchive}
              />
            ) : null}

            {route.page === 'news' ? (
              <NewsPage
                issue={displayedIssue}
                section={route.newsSection ?? 'domestic'}
                archive={isArchive}
              />
            ) : null}

            {route.page === 'light' ? (
              <LightPage issue={displayedIssue} archive={isArchive} />
            ) : null}

            {route.page === 'life' ? (
              <LifePage
                issue={displayedIssue}
                section={route.lifeSection ?? 'weather'}
                archive={isArchive}
              />
            ) : null}

            {route.page === 'more' ? (
              <MorePage
                issue={displayedIssue}
                standalone={standalone}
                entries={archiveEntries}
                loadingArchive={archiveLoading}
                pendingDate={archivePendingDate}
                latestDate={latest?.date ?? null}
                today={today}
                onSelectArchive={(date) => void selectArchive(date)}
                onCopy={() => void handleCopy()}
                onInstall={() => void handleInstall()}
                onOpenArchive={() => openArchive()}
                onRefreshLatest={() => refreshLatest(true)}
              />
            ) : null}
          </>
        ) : (
          <ErrorScreen
            message={error || '暂时没有拿到日报数据。'}
            onRetry={() => void refreshLatest(true)}
            retrying={refreshing}
          />
        )}
      </div>

      {displayedIssue ? (
        <BottomNav page={route.page} newsSection={route.newsSection} />
      ) : null}

      {sheet === 'archive' ? (
        <ArchiveSheet
          entries={archiveEntries}
          loading={archiveLoading}
          pendingDate={archivePendingDate}
          latestDate={latest?.date ?? null}
          onSelect={(date) => void selectArchive(date)}
          onClose={closeSheet}
        />
      ) : null}

      {sheet === 'install' ? <InstallSheet onClose={closeSheet} /> : null}

      <div
        className={`toast ${toast ? 'toast-visible' : ''}`}
        role="status"
        aria-live="polite"
      >
        {toast}
      </div>
    </div>
  )
}
