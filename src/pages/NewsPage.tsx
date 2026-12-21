import { PageHeader } from '../components/PageHeader'
import { StorySection, WeiboSection } from '../components/IssueSections'
import type { NewsSection } from '../lib/routing'
import type { Issue } from '../types'

interface NewsPageProps {
  issue: Issue
  section: NewsSection
}

const sections: Array<{
  key: NewsSection
  label: string
  count: (issue: Issue) => number
}> = [
  { key: 'domestic', label: '国内', count: (issue) => issue.domestic.length },
  { key: 'world', label: '国外', count: (issue) => issue.international.length },
  { key: 'weibo', label: '微博', count: (issue) => issue.weibo.length },
]

export function NewsPage({ issue, section }: NewsPageProps) {
  return (
    <>
      <PageHeader
        issue={issue}
        title="资讯"
        lead="国内、国外和微博热榜，分开看更轻松。"
      />

      <nav className="page-tabs" aria-label="资讯分类">
        {sections.map((item) => {
          const isActive = item.key === section
          return (
            <a
              key={item.key}
              className={`page-tab ${isActive ? 'page-tab-active' : ''}`}
              href={`#/news/${item.key}`}
              aria-current={isActive ? 'page' : undefined}
            >
              {item.label}
              <span className="page-tab-count">{item.count(issue)}</span>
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
      </main>
    </>
  )
}
