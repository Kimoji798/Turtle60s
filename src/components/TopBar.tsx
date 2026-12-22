import { MoonIcon, SunIcon, TurtleMark } from './Icons'
import type { Theme } from '../lib/theme'

interface TopBarProps {
  theme: Theme
  viewingArchive: boolean
  onToggleTheme: () => void
  onBackToLatest: () => void
  onOpenArchive: () => void
}

export function TopBar({
  theme,
  viewingArchive,
  onToggleTheme,
  onBackToLatest,
  onOpenArchive,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand" aria-label="Turtle60s">
        <TurtleMark size={36} />
        <span className="brand-name">
          Turtle<span className="brand-60">60</span><span className="brand-s">s</span>
        </span>
      </div>

      <div className="topbar-actions">
        {viewingArchive ? (
          <button
            type="button"
            className="pill pill-strong topbar-back"
            onClick={onBackToLatest}
            aria-label="回到最新"
          >
            最新
          </button>
        ) : null}
        <button
          type="button"
          className="pill topbar-archive"
          onClick={onOpenArchive}
        >
          往期
        </button>
        <button
          type="button"
          className="icon-button theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
          title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
        >
          {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
        </button>
      </div>
    </header>
  )
}

