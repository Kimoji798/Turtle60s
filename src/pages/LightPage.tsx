import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { JokeCard } from '../components/IssueSections'
import { RandomBox } from '../components/RandomBox'
import { getCachedLightPools, loadLightPools } from '../lib/data'
import type { LightPools } from '../lib/light'
import type { Issue } from '../types'

export function LightPage({
  issue,
  archive = false,
}: {
  issue: Issue
  archive?: boolean
}) {
  const cachedPools = getCachedLightPools(issue.date)
  const [pools, setPools] = useState<LightPools | null>(cachedPools)
  const [poolLoading, setPoolLoading] = useState(cachedPools === null)
  const [poolError, setPoolError] = useState('')
  const [joke, setJoke] = useState(issue.joke)
  const [jokeCursor, setJokeCursor] = useState(-1)

  useEffect(() => {
    setJoke(issue.joke)
    setJokeCursor(-1)
  }, [issue.date, issue.joke.source, issue.joke.text])

  useEffect(() => {
    const cached = getCachedLightPools(issue.date)
    if (cached) {
      setPools(cached)
      setPoolError('')
      setPoolLoading(false)
      return
    }

    let cancelled = false
    setPools(null)
    setPoolLoading(true)
    setPoolError('')

    loadLightPools(issue.date)
      .then((data) => {
        if (cancelled) return
        setPools(data)
      })
      .catch(() => {
        if (!cancelled) {
          setPoolError(
            archive
              ? '这一期的随机盒子还没有存档。'
              : '随机盒子暂时没有拿到，晚点刷新看看。',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setPoolLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [archive, issue.date])

  const jokes = pools?.pools.duanzi ?? []
  const cycleJoke = () => {
    if (jokes.length === 0) return
    const next = (jokeCursor + 1) % jokes.length
    setJokeCursor(next)
    setJoke(jokes[next])
  }

  return (
    <>
      <PageHeader
        issue={issue}
        title="轻松"
      />
      <main>
        <JokeCard
          text={joke.text}
          source={joke.source}
          onRefresh={jokes.length > 0 ? cycleJoke : undefined}
        />
        <RandomBox pools={pools} loading={poolLoading} error={poolError} />
      </main>
    </>
  )
}
