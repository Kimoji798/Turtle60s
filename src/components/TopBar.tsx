import { ArchiveIcon, RefreshIcon, TurtleMark } from './Icons'

interface TopBarProps {
  refreshing: boolean
  viewingArchive: boolean
  onRefresh: () => void
  onOpenArchive: () => void
  onBackToLatest: () => void
}

export function TopBar({
  refreshing,
  viewingArchive,
  onRefresh,
  onOpenArchive,
  onBackToLatest,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand" aria-label="Turtle60s">
        <TurtleMark size={36} />
        <span className="brand-name">
          Turtle<span>60s</span>
        </span>
      </div>

      <div className="topbar-actions">
        {viewingArchive ? (
          <button type="button" className="pill pill-strong" onClick={onBackToLatest}>
            回到最新
          </button>
        ) : (
          <button
            type="button"
            className="icon-button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="刷新日报"
            title="刷新日报"
          >
            <RefreshIcon className={refreshing ? 'is-spinning' : undefined} size={18} />
          </button>
        )}

        <button type="button" className="pill" onClick={onOpenArchive}>
          <ArchiveIcon size={16} />
          往期
        </button>
      </div>
    </header>
  )
}

