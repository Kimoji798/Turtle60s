export type NewsGroupKey = 'news' | 'hot' | 'rank' | 'tech'

export type NewsChannelKey =
  | 'domestic'
  | 'world'
  | 'headlines'
  | 'weibo'
  | 'zhihu'
  | 'douyin'
  | 'bili'
  | 'rednote'
  | 'dongchedi'
  | 'tieba'
  | 'toutiao'
  | 'baidu-hot'
  | 'douban'
  | 'maoyan'
  | 'ncm'
  | 'hupu'
  | 'it-news'
  | 'ai-news'
  | 'hacker-news'
  | 'github'
  | '36kr'
  | 'sina-finance'
  | 'stock'

export interface NewsChannelDef {
  key: NewsChannelKey
  label: string
  group: NewsGroupKey
}

export interface NewsGroupDef {
  key: NewsGroupKey
  label: string
  defaultChannel: NewsChannelKey
  channels: NewsChannelDef[]
}

function channel(
  key: NewsChannelKey,
  label: string,
  group: NewsGroupKey,
): NewsChannelDef {
  return { key, label, group }
}

function group(
  key: NewsGroupKey,
  label: string,
  defaultChannel: NewsChannelKey,
  channels: NewsChannelDef[],
): NewsGroupDef {
  return { key, label, defaultChannel, channels }
}

export const NEWS_GROUPS: NewsGroupDef[] = [
  group('news', '新闻', 'domestic', [
    channel('domestic', '国内', 'news'),
    channel('world', '国外', 'news'),
    channel('headlines', '要闻榜', 'news'),
    channel('weibo', '微博', 'news'),
  ]),
  group('hot', '热榜', 'zhihu', [
    channel('zhihu', '知乎', 'hot'),
    channel('douyin', '抖音', 'hot'),
    channel('bili', 'B站', 'hot'),
    channel('rednote', '小红书', 'hot'),
    channel('dongchedi', '懂车帝', 'hot'),
    channel('tieba', '百度贴吧', 'hot'),
    channel('toutiao', '今日头条', 'hot'),
    channel('baidu-hot', '百度热搜', 'hot'),
  ]),
  group('rank', '榜单', 'douban', [
    channel('douban', '豆瓣', 'rank'),
    channel('maoyan', '猫眼', 'rank'),
    channel('ncm', '网易云音乐', 'rank'),
    channel('hupu', '虎扑', 'rank'),
  ]),
  group('tech', '财经科技', 'it-news', [
    channel('it-news', 'IT之家', 'tech'),
    channel('ai-news', 'AI资讯', 'tech'),
    channel('hacker-news', 'Hacker News', 'tech'),
    channel('github', 'GitHub', 'tech'),
    channel('36kr', '36氪', 'tech'),
    channel('sina-finance', '新浪财经', 'tech'),
    channel('stock', '股票', 'tech'),
  ]),
]

export const NEWS_CHANNELS: NewsChannelDef[] = NEWS_GROUPS.flatMap(
  (item) => item.channels,
)

export const NEWS_CHANNEL_MAP: Record<NewsChannelKey, NewsChannelDef> =
  Object.fromEntries(
    NEWS_CHANNELS.map((item) => [item.key, item]),
  ) as Record<NewsChannelKey, NewsChannelDef>

export const NEWS_CHANNEL_KEYS: NewsChannelKey[] = NEWS_CHANNELS.map(
  (item) => item.key,
)

export function isNewsChannelKey(value: unknown): value is NewsChannelKey {
  return (
    typeof value === 'string' &&
    NEWS_CHANNEL_KEYS.includes(value as NewsChannelKey)
  )
}

export function newsGroupForChannel(key: NewsChannelKey): NewsGroupDef {
  const groupKey = NEWS_CHANNEL_MAP[key].group
  return NEWS_GROUPS.find((item) => item.key === groupKey) ?? NEWS_GROUPS[0]
}
