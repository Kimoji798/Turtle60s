import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { JokeCard } from '../components/IssueSections'
import { RandomBox } from '../components/RandomBox'
import { loadLightPools } from '../lib/data'
import type { LightPools } from '../lib/light'
import type { Issue } from '../types'

export function LightPage({ issue }: { issue: Issue }) {
  const [pools, setPools] = useState<LightPools | null>(null)
  const [poolLoading, setPoolLoading] = useState(true)
  const [poolError, setPoolError] = useState('')
  const [joke, setJoke] = useState(issue.joke)
  const [jokeCursor, setJokeCursor] = useState(-1)

  useEffect(() => {
    setJoke(issue.joke)
    setJokeCursor(-1)
  }, [issue.date, issue.joke.source, issue.joke.text])

  useEffect(() => {
    let cancelled = false
    setPoolLoading(true)
    setPoolError('')

    loadLightPools()
      .then((data) => {
        if (cancelled) return
        setPools(data)
      })
      .catch(() => {
        if (!cancelled) {
          setPoolError('随机盒子暂时没有拿到，晚点刷新看看。')
        }
      })
      .finally(() => {
        if (!cancelled) setPoolLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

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
        lead="每日一条段子，再加一个可以随手换的随机盒子。"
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
