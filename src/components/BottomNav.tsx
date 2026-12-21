import type { MouseEvent } from 'react'
import type { AppPage, NewsSection } from '../lib/routing'
import { LifeIcon, MoreIcon, NewsIcon, SparkIcon, TodayIcon } from './Icons'

interface BottomNavProps {
  page: AppPage
  newsSection: NewsSection | null
}

const tabs: Array<{
  page: AppPage
  label: string
  Icon: typeof TodayIcon
}> = [
  { page: 'today', label: '早报', Icon: TodayIcon },
  { page: 'news', label: '资讯', Icon: NewsIcon },
  { page: 'light', label: '轻松', Icon: SparkIcon },
  { page: 'life', label: '生活', Icon: LifeIcon },
  { page: 'more', label: '更多', Icon: MoreIcon },
]

export function BottomNav({ page, newsSection }: BottomNavProps) {
  const handleActiveClick = (
    event: MouseEvent<HTMLAnchorElement>,
    isActive: boolean,
  ) => {
    if (!isActive) return
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <nav className="bottom-nav" aria-label="主导航">
      <div className="bottom-nav-inner">
        {tabs.map(({ page: target, label, Icon }) => {
          const isActive = page === target
          const href =
            target === 'news'
              ? `#/news/${newsSection ?? 'domestic'}`
              : `#/${target}`

          return (
            <a
              key={target}
              className={`bottom-nav-item ${isActive ? 'bottom-nav-item-active' : ''}`}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              onClick={(event) => handleActiveClick(event, isActive)}
            >
              <span className="bottom-nav-icon">
                <Icon size={20} />
              </span>
              <span>{label}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}
