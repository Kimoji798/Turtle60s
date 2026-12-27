import type { Issue } from '../types'
import { CopyIcon, PlusSquareIcon } from './Icons'

interface IssueFooterProps {
  issue: Issue
}

interface IssueActionsProps {
  standalone: boolean
  onCopy: () => void
  onInstall: () => void
}

const sourceStateLabels: Record<string, string> = {
  ok: '正常',
  fallback: '备用',
  error: '暂不可用',
  partial: '部分',
}

export function IssueActions({
  standalone,
  onCopy,
  onInstall,
}: IssueActionsProps) {
  return (
    <>
      <div className="action-row">
        <button type="button" className="primary-button" onClick={onCopy}>
          <CopyIcon size={17} />
          复制本期文字
        </button>
        {!standalone ? (
          <button type="button" className="secondary-button" onClick={onInstall}>
            <PlusSquareIcon size={17} />
            安装到主屏幕
          </button>
        ) : null}
      </div>

      {standalone ? (
        <p className="standalone-note">你正在从主屏幕打开这份早报。</p>
      ) : null}
    </>
  )
}

export function IssueFooter({ issue }: IssueFooterProps) {
  return (
    <>
      <details className="source-details">
        <summary>
          <span>数据来源与更新说明</span>
          <span className="details-mark" aria-hidden="true">
            +
          </span>
        </summary>
        <div className="details-body">
          <p>
            60 秒内容来自公开的 60s 日报；国内、国外新闻来自公开 RSS 与新闻源；
            资讯分组和热榜来自 60s API 及其公开镜像（Hacker News 走官方接口）；
            段子来自 60s 段子接口，失败时使用本地精选；金价、银价来自 60s 和金价网；
            铜价来自长江有色和 Yahoo；陕西油价来自 60s 和油价调整历史；
            汇率前值来自 Frankfurter；三地天气来自腾讯，未来预报来自 Open-Meteo；
            历史、必应壁纸和每日一言来自公开内容源。
          </p>

          <ul className="source-list">
            {issue.sources.map((source) => (
              <li key={source.id}>
                <span
                  className={`source-dot source-dot-${source.status}`}
                  aria-hidden="true"
                />
                <span>{source.label}</span>
                <span className="source-state">
                  {sourceStateLabels[source.status] ?? source.status}
                </span>
              </li>
            ))}
          </ul>

          <p className="source-note">
            60s 源每半小时自动尝试更新，官方说明正常情况最晚上午 10 点完成，
            实际会有波动。本站每天 07:00 后等待当天的 60 秒内容出现，再发送微信提醒。
          </p>
        </div>
      </details>

      <footer className="site-footer">
        <p>
          Turtle<span>60s</span>
        </p>
        <p>每天一分钟，看看今天。</p>
      </footer>
    </>
  )
}
