import { TurtleMark, RefreshIcon } from './Icons'

export function LoadingScreen() {
  return (
    <main className="center-screen" aria-busy="true">
      <TurtleMark size={72} />
      <p className="center-title">正在准备今天的早报</p>
      <p className="center-sub">每天一分钟，看看今天。</p>
      <span className="loading-line" aria-hidden="true">
        <span />
      </span>
    </main>
  )
}

interface ErrorScreenProps {
  message: string
  onRetry: () => void
  retrying: boolean
}

export function ErrorScreen({ message, onRetry, retrying }: ErrorScreenProps) {
  return (
    <main className="center-screen">
      <TurtleMark size={72} />
      <h1 className="center-title">暂时翻不开今天的早报</h1>
      <p className="center-sub">{message}</p>
      <button
        type="button"
        className="primary-button center-button"
        onClick={onRetry}
        disabled={retrying}
      >
        <RefreshIcon size={17} className={retrying ? 'is-spinning' : undefined} />
        {retrying ? '再试一次中…' : '重新加载'}
      </button>
    </main>
  )
}
