import type { ArchiveEntry } from '../types'
import { dateLabel } from '../lib/dates'
import {
  ChevronRightIcon,
  CloseIcon,
  ShareIcon,
  PlusSquareIcon,
} from './Icons'

interface ArchiveSheetProps {
  entries: ArchiveEntry[]
  loading: boolean
  pendingDate: string | null
  latestDate: string | null
  onSelect: (date: string) => void
  onClose: () => void
}

export function ArchiveSheet({
  entries,
  loading,
  pendingDate,
  latestDate,
  onSelect,
  onClose,
}: ArchiveSheetProps) {
  return (
    <div className="sheet-layer">
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="关闭往期"
        onClick={onClose}
      />
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-sheet-title"
      >
        <header className="sheet-head">
          <div>
            <p className="eyebrow">ARCHIVE</p>
            <h2 id="archive-sheet-title">往期</h2>
            <p className="sheet-sub">
              {loading
                ? '正在翻找以前的日子…'
                : `从今天开始积累，共 ${entries.length} 期`}
            </p>
          </div>
          <button
            type="button"
            className="icon-button sheet-close"
            onClick={onClose}
            aria-label="关闭"
            autoFocus
          >
            <CloseIcon size={18} />
          </button>
        </header>

        {loading ? (
          <div className="archive-list" aria-label="正在加载往期">
            {[0, 1, 2].map((item) => (
              <div className="archive-skeleton" key={item} />
            ))}
          </div>
        ) : entries.length > 0 ? (
          <div className="archive-list">
            {entries.map((entry) => {
              const isLatest = entry.date === latestDate
              const isPending = entry.date === pendingDate

              return (
                <button
                  type="button"
                  className={`archive-row ${isLatest ? 'archive-row-latest' : ''}`}
                  key={entry.date}
                  onClick={() => onSelect(entry.date)}
                  disabled={pendingDate !== null}
                >
                  <span className="archive-date">{dateLabel(entry.date)}</span>
                  <span className="archive-weekday">{entry.weekday}</span>
                  {isLatest ? <span className="latest-badge">最新</span> : null}
                  <span className="archive-arrow">
                    {isPending ? (
                      <span className="mini-spinner" aria-hidden="true" />
                    ) : (
                      <ChevronRightIcon size={17} />
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="sheet-empty">还没有往期记录，明天再来看看。</p>
        )}
      </section>
    </div>
  )
}

interface InstallSheetProps {
  onClose: () => void
}

export function InstallSheet({ onClose }: InstallSheetProps) {
  return (
    <div className="sheet-layer">
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="关闭安装说明"
        onClick={onClose}
      />
      <section
        className="sheet install-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-sheet-title"
      >
        <header className="sheet-head">
          <div>
            <p className="eyebrow">INSTALL</p>
            <h2 id="install-sheet-title">添加到主屏幕</h2>
            <p className="sheet-sub">以后点图标，一分钟看完今天的早报。</p>
          </div>
          <button
            type="button"
            className="icon-button sheet-close"
            onClick={onClose}
            aria-label="关闭"
            autoFocus
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="install-body">
          <div className="install-block">
            <p className="install-label">iPhone / iPad</p>
            <ol className="install-steps">
              <li>
                <span className="install-step-mark">1</span>
                <span>
                  用 <strong>Safari</strong> 打开本页。如果是在微信里点进来的，
                  先点右上角「···」→「在浏览器打开」。
                </span>
              </li>
              <li>
                <span className="install-step-mark">2</span>
                <span className="install-step-icon">
                  点底部工具栏的 <ShareIcon size={17} />「分享」。
                </span>
              </li>
              <li>
                <span className="install-step-mark">3</span>
                <span className="install-step-icon">
                  选择 <PlusSquareIcon size={17} />「添加到主屏幕」，再点右上角「添加」。
                </span>
              </li>
            </ol>
          </div>

          <div className="install-block install-block-compact">
            <p className="install-label">Android</p>
            <p>在浏览器菜单里选择「添加到主屏幕」或「安装应用」。</p>
          </div>
        </div>

        <button type="button" className="primary-button install-done" onClick={onClose}>
          知道了
        </button>
      </section>
    </div>
  )
}
