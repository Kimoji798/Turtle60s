function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`
}

export function ProfileCard() {
  const createdAt = formatDate(__APP_CREATED_AT__)
  const updatedAt = formatDate(__APP_UPDATED_AT__)
  const createdYear = __APP_CREATED_AT__.slice(0, 4)

  return (
    <aside className="profile-card" aria-label="关于作者">
      <div className="profile-card-top">
        <span className="profile-card-mark" aria-hidden="true">
          K
        </span>
        <div>
          <p className="profile-card-overline">Designed by</p>
          <p className="profile-card-name">Kimoji798</p>
        </div>
        <span className="profile-card-chip">Turtle60s</span>
      </div>
      <p className="profile-card-tagline">
        in {createdYear} · 每天一分钟，看看今天。
      </p>
      <dl className="profile-card-meta">
        <div>
          <dt>Email</dt>
          <dd>
            <a href="mailto:1435088071@qq.com">1435088071@qq.com</a>
          </dd>
        </div>
        <div>
          <dt>创建</dt>
          <dd>{createdAt}</dd>
        </div>
        <div>
          <dt>最新修改</dt>
          <dd>{updatedAt}</dd>
        </div>
      </dl>
    </aside>
  )
}
