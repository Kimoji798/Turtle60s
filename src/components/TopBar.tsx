import { TurtleMark } from './Icons'

interface TopBarProps {
  viewingArchive: boolean
  onBackToLatest: () => void
}

export function TopBar({
  viewingArchive,
  onBackToLatest,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand" aria-label="Turtle60s">
        <TurtleMark size={36} />
        <span className="brand-name">
          Turtle<span className="brand-60">60</span><span className="brand-s">s</span>
        </span>
      </div>

      {viewingArchive ? (
        <div className="topbar-actions">
          <button type="button" className="pill pill-strong" onClick={onBackToLatest}>
            回到最新
          </button>
        </div>
      ) : null}
    </header>
  )
}

