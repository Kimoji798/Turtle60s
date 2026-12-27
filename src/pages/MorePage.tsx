import { useState } from 'react'
import { IssueInstallAction, IssueFooter } from '../components/IssueFooter'
import { ProfileCard } from '../components/ProfileCard'
import { PageHeader } from '../components/PageHeader'
import { ArchiveIcon, ChevronRightIcon, CopyIcon, RefreshIcon } from '../components/Icons'
import { dateLabel } from '../lib/dates'
import type { ArchiveEntry, Issue } from '../types'

interface MorePageProps {
  issue: Issue
  standalone: boolean
  entries: ArchiveEntry[]
  loadingArchive: boolean
  pendingDate: string | null
  latestDate: string | null
  today: string
  onSelectArchive: (date: string) => void
  onCopy: () => void
  onInstall: () => void
  onOpenArchive: () => void
  onRefreshLatest: () => Promise<void>
}

const GITHUB_TOKEN_KEY = 'turtle60s.github-token'
const WORKFLOW_PAGE_URL =
  'https://github.com/Kimoji798/Turtle60s/actions/workflows/pages.yml'
const WORKFLOW_DISPATCH_URL =
  'https://api.github.com/repos/Kimoji798/Turtle60s/actions/workflows/pages.yml/dispatches'

function readSavedToken(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(GITHUB_TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

function normalizeTokenInput(raw: string): { value: string; error: string } {
  let value = raw.trim()
  value = value
    .replace(/^["'“”‘’]+/, '')
    .replace(/["'“”‘’]+$/, '')
    .trim()
  value = value.replace(/^Bearer\s+/i, '').trim()
  value = value
    .replace(/^["'“”‘’]+/, '')
    .replace(/["'“”‘’]+$/, '')
    .trim()
  value = value.replace(/[\u200b-\u200d\ufeff]/g, '')
  if (!value) return { value: '', error: '' }
  if (/[\s\u0080-\uffff]/.test(value) || !/^[\x21-\x7e]+$/.test(value)) {
    return {
      value,
      error:
        'Token 里含有中文、空格或其他非 ASCII 字符。请只粘贴 GitHub Token 本身，不要带说明文字、引号、Bearer 前缀或换行。',
    }
  }
  return { value, error: '' }
}

function relativeDayLabel(date: string, today: string): string | null {
  const difference =
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) /
    86_400_000
  if (difference === 0) return '今天'
  if (difference === 1) return '昨天'
  if (difference === 2) return '前天'
  return null
}

export function MorePage({
  issue,
  standalone,
  entries,
  loadingArchive,
  pendingDate,
  latestDate,
  today,
  onSelectArchive,
  onCopy,
  onInstall,
  onOpenArchive,
  onRefreshLatest,
}: MorePageProps) {
  const recentEntries = entries.slice(0, 3)
  const [token, setToken] = useState(readSavedToken)
  const [tokenDraft, setTokenDraft] = useState(token)
  const [showToken, setShowToken] = useState(() => readSavedToken().length === 0)
  const [triggering, setTriggering] = useState(false)
  const [manualMessage, setManualMessage] = useState('')
  const [manualError, setManualError] = useState('')

  const saveToken = () => {
    const normalized = normalizeTokenInput(tokenDraft)
    if (normalized.error) {
      setShowToken(true)
      setManualError(normalized.error)
      return
    }
    const value = normalized.value
    setToken(value)
    setTokenDraft(value)
    try {
      if (value) {
        window.localStorage.setItem(GITHUB_TOKEN_KEY, value)
      } else {
        window.localStorage.removeItem(GITHUB_TOKEN_KEY)
      }
    } catch {
      setManualError('浏览器禁止保存本地存储，Token 只在本次打开期间有效。')
    }
    setShowToken(value.length === 0)
    setManualError('')
    setManualMessage(
      value
        ? 'Token 已保存，仅存在当前浏览器。'
        : 'Token 已清除。',
    )
  }

  const clearToken = () => {
    setToken('')
    setTokenDraft('')
    setShowToken(true)
    setManualMessage('')
    setManualError('')
    try {
      window.localStorage.removeItem(GITHUB_TOKEN_KEY)
    } catch {
      // The in-memory token is already cleared.
    }
  }

  const triggerManualUpdate = async () => {
    // Use the value currently in the input too, so pasting a new token and
    // pressing “手动更新” without pressing save cannot silently use the old one.
    const normalized = normalizeTokenInput(tokenDraft.trim() ? tokenDraft : token)
    if (normalized.error) {
      setShowToken(true)
      setManualError(normalized.error)
      return
    }
    const value = normalized.value
    if (!value) {
      setShowToken(true)
      setManualError('请先保存 GitHub Token，或者直接在 GitHub Actions 里手动运行。')
      return
    }
    if (value !== token) {
      setToken(value)
      setTokenDraft(value)
      setShowToken(false)
      try {
        window.localStorage.setItem(GITHUB_TOKEN_KEY, value)
      } catch {
        // The in-memory token still works for this request.
      }
    }
    setTriggering(true)
    setManualError('')
    setManualMessage('')
    try {
      const response = await fetch(WORKFLOW_DISPATCH_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${value}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ ref: 'main', inputs: { notify: 'false' } }),
      })
      if (!response.ok) {
        let detail = ''
        try {
          const payload = await response.json()
          if (
            payload &&
            typeof payload === 'object' &&
            'message' in payload &&
            typeof payload.message === 'string'
          ) {
            detail = payload.message
          }
        } catch {
          // GitHub may return an empty or non-JSON error body.
        }
        const suffix = detail ? `：${detail}` : ''
        if (response.status === 401) {
          throw new Error(
            `GitHub 返回 401${suffix}。Token 无效、已过期或被撤销，不是权限问题。请重新生成；如果刚粘贴了新 Token，请先点「保存 Token」再试。`,
          )
        }
        if (response.status === 403) {
          throw new Error(
            `GitHub 返回 403${suffix}。请先确认 Token 的 Repository access 包含 Turtle60s；如果权限和仓库都正确，Fine-grained Token 仍可能被 workflow dispatch 拒绝，请改用 Classic Token 并勾选 repo。`,
          )
        }
        if (response.status === 404) {
          throw new Error('找不到 pages.yml 工作流，请检查仓库和 workflow 名称。')
        }
        throw new Error(`GitHub 返回 HTTP ${response.status}${suffix}`)
      }
      setManualMessage(
        '已触发重新抓取。GitHub Actions 最多等待 15 分钟；完成后点「刷新当前数据」。',
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '触发失败，请稍后再试。'
      setManualError(
        /ISO-8859-1|ISO 8859-1/i.test(message)
          ? 'Token 里含有中文、空格或其他非 ASCII 字符。请清除 Token 后只重新粘贴 Token 本身。'
          : message,
      )
    } finally {
      setTriggering(false)
    }
  }

  const refreshCurrentData = async () => {
    setManualMessage('正在重新读取线上数据…')
    setManualError('')
    try {
      await onRefreshLatest()
      setManualMessage('已重新读取线上数据。')
    } catch {
      setManualError('刷新失败，请稍后再试。')
    }
  }

  return (
    <>
      <PageHeader
        issue={issue}
        title="更多"
      />
      <main>
        <section className="panel more-panel" aria-labelledby="more-archive-title">
          <header className="panel-head panel-head-tight">
            <div>
              <h2 id="more-archive-title" className="panel-title panel-title-dark">
                往期早报
              </h2>
            </div>
          </header>
          {recentEntries.length > 0 ? (
            <div
              className="more-archive-list"
              aria-busy={loadingArchive}
              aria-label="最近三期"
            >
              {recentEntries.map((entry) => {
                const isLatest = entry.date === latestDate
                const isPending = entry.date === pendingDate
                return (
                  <button
                    type="button"
                    className={`archive-row more-archive-row ${
                      isLatest ? 'archive-row-latest' : ''
                    }`}
                    key={entry.date}
                    onClick={() => onSelectArchive(entry.date)}
                    disabled={pendingDate !== null}
                  >
                    <span className="archive-date">{dateLabel(entry.date)}</span>
                    <span className="archive-weekday">
                      {relativeDayLabel(entry.date, today) ?? entry.weekday}
                    </span>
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
            <p className="empty-state">还没有往期记录，明天再来看看。</p>
          )}
          <div className="more-archive-actions">
            <button
              type="button"
              className="primary-button more-button"
              onClick={onCopy}
            >
              <CopyIcon size={17} />
              复制本期文字
            </button>
            <button
              type="button"
              className="secondary-button more-button"
              onClick={onOpenArchive}
            >
              <ArchiveIcon size={17} />
              查看全部往期
            </button>
          </div>
        </section>

        <IssueInstallAction standalone={standalone} onInstall={onInstall} />

        {issue.date === latestDate ? (
        <section
          className="panel more-panel manual-update-panel"
          aria-labelledby="manual-update-title"
        >
          <header className="panel-head panel-head-tight">
            <div>
              <h2 id="manual-update-title" className="panel-title panel-title-dark">
                手动更新
              </h2>
            </div>
          </header>
          <p className="manual-update-copy">
            线上停在旧日期、抓取失败或数据不完整时，可以在这里触发重新抓取和部署。
          </p>
          <div className="manual-update-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => void triggerManualUpdate()}
              disabled={triggering}
            >
              <RefreshIcon
                className={triggering ? 'is-spinning' : undefined}
                size={16}
              />
              手动更新
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void refreshCurrentData()}
            >
              刷新当前数据
            </button>
          </div>
          {manualMessage ? (
            <p className="manual-update-status" role="status">
              {manualMessage}
            </p>
          ) : null}
          {manualError ? (
            <p className="manual-update-error" role="alert">
              {manualError}
            </p>
          ) : null}
          <div className="manual-update-token">
            {showToken ? (
              <>
                <label className="manual-update-label" htmlFor="manual-update-token">
                  GitHub Token
                </label>
                <input
                  id="manual-update-token"
                  className="manual-update-input"
                  type="password"
                  value={tokenDraft}
                  onChange={(event) => setTokenDraft(event.target.value)}
                  placeholder="ghp_... 或 github_pat_..."
                  autoComplete="off"
                  spellCheck={false}
                />
                <div className="manual-update-token-actions">
                  <button
                    type="button"
                    className="secondary-button manual-update-small"
                    onClick={saveToken}
                  >
                    保存 Token
                  </button>
                  {token ? (
                    <button
                      type="button"
                      className="manual-update-text-button"
                      onClick={clearToken}
                    >
                      清除
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="manual-update-token-saved">
                <span>GitHub Token 已保存在当前浏览器。</span>
                <div className="manual-update-token-actions">
                  <button
                    type="button"
                    className="manual-update-text-button"
                    onClick={() => setShowToken(true)}
                  >
                    更换
                  </button>
                  <button
                    type="button"
                    className="manual-update-text-button"
                    onClick={clearToken}
                  >
                    清除
                  </button>
                </div>
              </div>
            )}
            <p className="manual-update-help">
              推荐 <strong>Classic Token</strong>，权限勾选 <strong>repo</strong>。
              Fine-grained Token 需要 Actions 读写，但部分账号调用 workflow dispatch 仍会返回
              403；遇到时请改用 Classic。Token 只保存在本机，不会写进仓库。{' '}
              <a
                href="https://github.com/settings/tokens/new"
                target="_blank"
                rel="noreferrer"
              >
                创建 Classic Token
              </a>
              {' · '}
              <a href={WORKFLOW_PAGE_URL} target="_blank" rel="noreferrer">
                打开 GitHub Actions
              </a>
            </p>
          </div>
        </section>
        ) : null}

        <ProfileCard />

        <IssueFooter issue={issue} />
      </main>
    </>
  )
}
