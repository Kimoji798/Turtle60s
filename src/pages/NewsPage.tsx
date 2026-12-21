import { ChannelPanel } from '../components/ChannelPanel'
import { PageHeader } from '../components/PageHeader'
import { StorySection, WeiboSection } from '../components/IssueSections'
import {
  NEWS_CHANNEL_MAP,
  NEWS_GROUPS,
  newsGroupForChannel,
} from '../lib/news'
import type { NewsChannelKey } from '../lib/news'
import type { NewsSection } from '../lib/routing'
import type { Issue } from '../types'

interface NewsPageProps {
  issue: Issue
  section: NewsSection
}

function countForChannel(issue: Issue, key: NewsChannelKey): number {
  if (key === 'domestic') return issue.domestic.length
  if (key === 'world') return issue.international.length
  if (key === 'weibo') return issue.weibo.length
  return issue.channels?.[key]?.views[0]?.items.length ?? 0
}

export function NewsPage({ issue, section }: NewsPageProps) {
  const activeGroup = newsGroupForChannel(section)
  const activeChannel = NEWS_CHANNEL_MAP[section]

  return (
    <>
      <PageHeader
        issue={issue}
        title="资讯"
        lead="新闻、热榜、榜单和科技，分组看更清楚。"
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
                {countForChannel(issue, item.key)}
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

        {section === 'weibo' ? <WeiboSection items={issue.weibo} /> : null}

        {section !== 'domestic' &&
        section !== 'world' &&
        section !== 'weibo' ? (
          <ChannelPanel
            channel={issue.channels?.[section]}
            fallbackLabel={activeChannel.label}
            groupLabel={activeGroup.label}
            emptyText="今天暂缺，明天抓取时会自动重试。"
          />
        ) : null}
      </main>
    </>
  )
}
