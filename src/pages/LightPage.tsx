import { useEffect, useRef, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { JokeCard } from '../components/IssueSections'
import { RandomBox } from '../components/RandomBox'
import { fetchLiveJoke, getLiveErrorMessage } from '../lib/live'
import type { Issue } from '../types'

export function LightPage({ issue }: { issue: Issue }) {
  const [joke, setJoke] = useState(issue.joke)
  const [jokeRefreshing, setJokeRefreshing] = useState(false)
  const [jokeError, setJokeError] = useState('')
  const jokeRequest = useRef<AbortController | null>(null)

  useEffect(() => {
    jokeRequest.current?.abort()
    jokeRequest.current = null
    setJoke(issue.joke)
    setJokeRefreshing(false)
    setJokeError('')
  }, [issue.date, issue.joke.source, issue.joke.text])

  useEffect(() => {
    return () => jokeRequest.current?.abort()
  }, [])

  const refreshJoke = async () => {
    if (jokeRefreshing) return

    const controller = new AbortController()
    jokeRequest.current?.abort()
    jokeRequest.current = controller
    setJokeRefreshing(true)
    setJokeError('')

    try {
      const next = await fetchLiveJoke(controller.signal)
      if (controller.signal.aborted) return
      setJoke(next)
    } catch (requestError) {
      if (controller.signal.aborted) return
      setJokeError(getLiveErrorMessage(requestError))
    } finally {
      if (jokeRequest.current === controller) {
        jokeRequest.current = null
        setJokeRefreshing(false)
      }
    }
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
          refreshing={jokeRefreshing}
          error={jokeError}
          onRefresh={() => void refreshJoke()}
        />
        <RandomBox />
      </main>
    </>
  )
}
