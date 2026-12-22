import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChannelPanel } from '../components/ChannelPanel'
import { PageHeader } from '../components/PageHeader'
import { StockSection } from '../components/StockSection'
import { StorySection, WeiboSection } from '../components/IssueSections'
import {
  NEWS_CHANNEL_MAP,
  NEWS_GROUPS,
  newsGroupForChannel,
} from '../lib/news'
import type { NewsChannelKey } from '../lib/news'
import { isLiveChannel, mergeLiveChannelDefaults } from '../lib/liveNews'
import type { NewsSection } from '../lib/routing'
import type { Issue } from '../types'

interface NewsPageProps {
  issue: Issue
  section: NewsSection
  archive?: boolean
}

function countForChannel(
  issue: Issue,
  key: NewsChannelKey,
  liveCounts: Partial<Record<NewsChannelKey, number>>,
): number {
  if (liveCounts[key] !== undefined) return liveCounts[key] as number
  if (key === 'domestic') return issue.domestic.length
  if (key === 'world') return issue.international.length
  if (key === 'weibo') return issue.weibo.length
  return issue.channels?.[key]?.views[0]?.items.length ?? 0
}

export function NewsPage({ issue, section, archive = false }: NewsPageProps) {
  const activeGroup = newsGroupForChannel(section)
  const activeChannel = NEWS_CHANNEL_MAP[section]
  const liveChannel = isLiveChannel(section) ? section : null
  const [liveCounts, setLiveCounts] = useState<
    Partial<Record<NewsChannelKey, number>>
  >({})

  useEffect(() => {
    setLiveCounts({})
  }, [issue.date])

  const handleLiveCount = useCallback(
    (key: NewsChannelKey, count: number) => {
      setLiveCounts((previous) =>
        previous[key] === count ? previous : { ...previous, [key]: count },
      )
    },
    [],
  )

  const channel = useMemo(() => {
    if (liveChannel) {
      return mergeLiveChannelDefaults(
        liveChannel,
        activeChannel.label,
        issue.channels?.[section],
      )
    }
    return issue.channels?.[section]
  }, [activeChannel.label, issue, liveChannel, section])

  return (
    <>
      <PageHeader
        issue={issue}
        title="资讯"
      />

      <nav
        className="page-tabs news-group-tabs"
        aria-label="资讯分组"
      >
        {NEWS_GROUPS.map((group) => {
          const isActive = group.key === activeGroup.key
          return (
            <a
              key={group.key}
              className={`page-tab ${isActive ? 'page-tab-active' : ''}`}
              href={`#/news/${group.defaultChannel}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {group.label}
            </a>
          )
        })}
      </nav>

      <nav
        className="page-tabs news-channel-tabs"
        aria-label={`${activeGroup.label}频道`}
      >
        {activeGroup.channels.map((item) => {
          const isActive = item.key === section
          return (
            <a
              key={item.key}
              className={`page-tab ${isActive ? 'page-tab-active' : ''}`}
              href={`#/news/${item.key}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.label}
              <span className="page-tab-count">
                {countForChannel(issue, item.key, liveCounts)}
              </span>
            </a>
          )
        })}
      </nav>

      <main>
        {section === 'domestic' ? (
          <StorySection
            kicker="02 / CHINA"
            title="国内新闻"
            stories={issue.domestic}
            emptyText="国内新闻暂时没有拿到，晚点刷新看看。"
          />
        ) : null}

        {section === 'world' ? (
          <StorySection
            kicker="03 / WORLD"
            title="国外新闻"
            stories={issue.international}
            emptyText="国外新闻暂时没有拿到，晚点刷新看看。"
          />
        ) : null}

        {section === 'stock' ? (
          <StockSection
            channel={issue.channels?.stock}
            refreshedAt={issue.generatedAt}
          />
        ) : null}

        {section === 'weibo' ? (
          <WeiboSection
            items={issue.weibo}
            entertainment={issue.weiboEntertainment}
            live={!archive}
            initialRefreshedAt={issue.generatedAt}
            onLiveCount={(count) => handleLiveCount('weibo', count)}
          />
        ) : null}

        {section !== 'domestic' &&
        section !== 'world' &&
        section !== 'weibo' &&
        section !== 'stock' ? (
          <ChannelPanel
            channel={channel}
            fallbackLabel={activeChannel.label}
            emptyText="今天暂缺，明天抓取时会自动重试。"
            live={!archive && liveChannel !== null}
            liveChannelKey={liveChannel ?? undefined}
            initialRefreshedAt={issue.generatedAt}
            onLiveCount={(count) => handleLiveCount(section, count)}
          />
        ) : null}
      </main>
    </>
  )
}
