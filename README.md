# Turtle60s

一个人的晨间早报：每天一分钟，看今日 60 秒、国内新闻、国外新闻、微博热榜和一条段子；现在把长页面拆成了「早报 / 资讯 / 轻松 / 生活 / 更多」五个页面，资讯按「新闻 / 热榜 / 榜单 / 财经科技」分组，随机内容每天预抓、点击本地轮换，生活页加入了西安、汉中、绥德三地天气、历史上的今天、金银铜油汇行情、必应壁纸和每日一言。

它是可以添加到 iPhone 主屏幕的 PWA，也是每天早上的 Server酱 微信提醒。

线上地址：<https://kimoji798.github.io/Turtle60s/>

![Turtle60s 手机预览](docs/preview.png)

![深色主题预览](docs/dark-preview.png)

![生活页预览](docs/life-preview.png)

![资讯页预览](docs/news-preview.png)

![行情卡片预览](docs/market-preview.png)

![股票指数预览](docs/stock-preview.png)

![轻松页预览](docs/light-preview.png)

## 现在有什么

底部有五个页面：

- **早报**：今日 60 秒（15 条）、60s 微语、日期、源更新状态、看今日原图；60 秒卡片背景和日期颜色每天轮换
- **资讯**：新闻 / 热榜 / 榜单 / 财经科技四个分组，二级频道一次只显示一个列表，频道标签带紧凑数量
  - 新闻：国内、国外、要闻榜、微博（热搜 / 文娱）
  - 热榜：知乎、抖音（热榜 / 娱乐）、B站（热榜 / 娱乐）、小红书、懂车帝、百度贴吧、今日头条、百度热搜
  - 榜单：豆瓣（5 个）、猫眼（实时票房 / 电视收视 / 网播热度 / 全球票房）、网易云音乐（6 个榜单）、虎扑
  - 财经科技：IT之家（最新 / 日榜 / 周榜 / 月榜）、AI 资讯、Hacker News（Top / New / Best）、GitHub、股票（A股 / 港股 / 美股 / 日股 / 欧股 / 亚太）、36氪、新浪财经
  - 微博、知乎、抖音、B站、小红书、懂车帝、百度贴吧、今日头条、百度热搜和猫眼实时三榜带刷新按钮与最近刷新时间；页面停留时每分钟自动刷新，接口失败会保留上次数据
  - 其余新增榜单（微博文娱 / 要闻、抖音娱乐、B站娱乐、虎扑、GitHub、财经、股票）按每天定时抓取
- **轻松**：每日段子 +「随机盒子」
  - 冷笑话、答案之书、运势、疯狂星期四文案、发病文学、唱鸭随机翻唱、随机颜色、化学物质
  - 每天定时预抓多批（普通类最多 50 条、每批 10 条；唱鸭最多 25 首、每批 5 首），同时写入 `public/data/light.json` 和 `public/data/archive/light/日期.json`；「换一条」在当前批轮换，「换一批」切到当天当前类目的下一组；听一首会排除前一天曲目
  - 应用启动时预加载并缓存随机池，切换页面不会重复拉取或显示「正在准备」
  - 不再每次实时请求 60s API；随机池可离线使用
  - 化学改用 PubChem 常见化合物池；颜色使用本地色卡
  - 当前卡片右上角可一键复制当前随机内容
- **生活**：顶部频道切换「天气 / 历史 / 行情 / 其他」
  - 天气：三地天气（可切换查看未来 5 天预报）、每日一言（每日一言放在天气频道最下方）
  - 历史：历史上的今天
  - 行情：二级标题切换金价 / 银价 / 铜价 / 油价 / 汇率（格式与资讯页二级频道一致）
    - 金价：今日金价、黄金9999、黄金T+D、伦敦金、纽约黄金，以及品牌金店、银行金条和黄金回收
    - 银价：国内银价、国际银价；铜价：长江现货 1#铜、COMEX 铜（备用）
    - 陕西油价：92/95/98 号汽油和 0 号柴油，以及下次调价提示
    - 汇率：美元/欧元/英镑/日元/港币兑人民币
    - 价格和涨跌数字都按当日方向着色：红色 ▲ 上涨、绿色 ▼ 下跌
    - 行情页右上角有「刷新」按钮，刷新当前选中的金价 / 银价 / 铜价 / 油价 / 汇率；当前 tab 每 5 分钟自动刷新，页面重新可见时也会刷新，打开行情页时先刷新一次
    - 刷新后涨跌额会按当天日报的前收重算；刷新结果按日期缓存在当前会话里，查看往期再返回最新期不会丢
  - 其他：今日壁纸
- **更多**：往期早报卡片直接显示最近 3 期（今天/昨天/前天优先），下方「查看全部往期」打开完整往期列表；另有「手动更新」、复制本期文字、安装引导、数据来源与抓取状态和作者名片
  - 手动更新：触发 GitHub Actions 重新抓取并部署；需要 GitHub Token（推荐 Classic Token + `repo` scope；Fine-grained Token 的 workflow dispatch 在部分账号上会返回 403），Token 仅保存在当前浏览器，不写入仓库；没有 Token 时也可以直接打开 Actions 页面手动 Run workflow
  - 触发后 Actions 最多等待 15 分钟；完成后点「刷新当前数据」重新读取线上 `latest.json`
- 每个页面右上角都有「往期」按钮；选择日期后当前页面直接显示那一期（不会跳回早报页），往期的随机盒子、听一首也读取当天的存档

其他：

- 每个频道有独立 hash 地址（例如 `#/news/zhihu`、`#/news/douban`、`#/news/hacker-news`、`#/light`、`#/life/weather`、`#/life/market`），支持前进后退、刷新和分享
- 往期列表从上线当天开始逐日积累
- 添加到主屏幕引导
- 品牌图标使用 `public/icon.jpeg`，主题色为琥珀橙 `#FF8C00`；标题 Turtle / 60 / s 在浅色下为深琥珀、琥珀橙、金色，深色下为暖白、橙色、蜂蜜色
- 支持浅色 / 深色主题，右上角月亮 / 太阳按钮切换，选择会记在本机
- 早报 60 秒卡片背景和日期文字按日期轮换每日配色
- 卡片内的装饰性英文小字已去掉
- 离线可读最近一期；每日固定内容和已缓存的随机池都可离线切换
- Server酱 推送正文现在包含三地天气、历史上的今天、每日一言和今日壁纸标题
- 数据源本次的抓取状态

页面仍然是公开只读的，不做登录和多用户。

## 更新时间核查：不能固定 7 点盲推

这是这个项目里最重要的一条。

我核查的是准备接入的 **60s 公开源**（不是某个微信群里某个人的手工发帖时间，那个无法访问）。

- [60s 项目官方说明](https://github.com/vikiboss/60s)：数据来自微信公众号，**每半小时自动尝试更新，正常情况下最晚上午 10 点完成**。
- 解析 60s 官方数据仓库在 2026-09-16 至 12-21 的 89 个日期首次数据提交：**55 天在 07:00 前，34 天在 07:00 或之后**；中位数 **05:32**，90% 在 **08:22** 前，最早 05:30，最晚 12:23。
- 结论：**不存在一个每天固定的“60s 更新时间”**。多数时候 7 点前已经有当天内容，但不能保证；如果硬在 7 点盲推，仍可能拿到昨天的内容，和“要在他更新之后再推”冲突。

API 返回的 `created` 字段可能是同一天后续重新生成的时间，不能直接当成首次可用时间；方法和口径见 [更新时间核查记录](docs/source-update-audit.md)。

所以实际策略是：

```text
每天 03:50 启动
  → 检查今天有没有新的 60s
  → 没有：继续等
  → 有：更新页面、部署
  → 不早于 07:00 发微信
  → 如果源站 7 点之后才更新，就等它出现后立即补推
```

具体来说：

- 如果源站 7 点前已完成更新，微信会在 **7 点左右**收到；
- 如果源站 7 点后才更新，页面和微信推送会顺延到当天内容出现之后；
- 如果到 09:40 仍没有当天内容，当天不会推旧内容冒充新内容；
- 页面在等待期间显示最近一期，并明确提示“今天的内容还没更新”。

GitHub Actions 的定时任务本身也有启动延迟（常见几分钟，偶尔更久）；如果要求精确到秒，需要换用独立服务器定时任务。当前版本优先保证“不早于更新”和“有当天内容才推”。

## 数据来源

| 内容 | 来源 | 说明 |
| --- | --- | --- |
| 今日 60 秒 | [60s API v3](https://github.com/vikiboss/60s) | 优先走 `/v3/60s`，v3 公共实例限流/Cloudflare 时使用公开镜像；再失败才用 60s 官方静态仓库，仍要求日期是当天；同时保存 `tip` 字段作为“60s 微语” |
| 微博热榜 | 60s API `/v3/weibo`，v2 兼容与 NewsNow 备用 | 取前 10 条；微博文娱榜和要闻榜从 s.weibo.com 的热搜分类页抓取 |
| 每日段子 | 60s API `/v3/duanzi`，v2 兼容；随机池来自 60s 仓库段子列表 | 失败或重复时用本地段子库；轻松页顶部的「换一条」从预抓段子池本地轮换 |
| 轻松页随机池 | 60s 仓库静态列表（冷笑话、答案、运势、KFC、发病、段子）、本地色卡、PubChem 化学池、唱鸭页面 | 每天定时预抓多批并写入 `light.json` 与 `archive/light/日期.json`；浏览器点击本地轮换，不实时请求 60s API；「换一批」是切换当天预抓的下一组，不是每次点击联网重抓；化学改用 PubChem，避免原来 ChemSpider 随机 ID 经常为空的问题 |
| 历史上的今天 | 百度百科历史事件 JSON | 直接抓取，取当天的 13 条左右事件，页面默认展示全部 |
| 三地天气 | 腾讯天气公开接口 + [Open-Meteo](https://open-meteo.com/) | 西安、汉中、绥德；当前天气来自腾讯，未来 5 天预报来自 Open-Meteo；每天定时抓取 |
| 每日一言 | 60s 项目的 hitokoto 数据 | 每天按日期取一条，尽量避开前一天重复 |
| 必应每日壁纸 | Bing Homepage Archive API | 保存当天图片标题、版权和 4K 原图链接 |
| 国内新闻 | 中国新闻网 RSS、界面新闻 RSS | 合并、去重后取 6 条 |
| 国外新闻 | 中国新闻网·国际 RSS、[参考消息](https://www.cankaoxiaoxi.com/) | 参考消息通过 [NewsNow](https://newsnow.busiyi.world/) 的公开接口获取 |
| 资讯频道 | 60s API：知乎、抖音、B站、百度贴吧、今日头条、百度热搜、小红书、懂车帝、豆瓣、网易云音乐、IT之家、猫眼实时榜；AI 资讯按当天日期请求；Hacker News 走 Firebase 官方 API；抖音娱乐、B站娱乐、猫眼全球票房、微博文娱 / 要闻、虎扑、GitHub、36氪、新浪财经和股票为额外直接抓取 | 每天和日报一起抓取，写入当天 issue JSON；页面只渲染当前频道；单个频道失败显示「今天暂缺」，不影响其他频道 |
| 股票指数 | 东方财富全球指数接口 | 15 个指数：上证、深证、创业板、沪深300、中证500、恒生、道琼斯、纳斯达克100、标普500、日经225、英国富时100、德国DAX30、法国CAC40、韩国KOSPI、印度孟买SENSEX；价格和涨跌数字沿用金价银价样式，红▲代表涨、绿▼代表跌 |
| 金价、银价 | 60s API v3 的贵金属行情 + 金价网 HTML 表格；手动刷新用 60s v3 / Gold API | 每天定时抓取；金价、银价涨跌来自金价网当日报价；金店、银行金条、回收价来自金价网，页面默认折叠；刷新按钮会更新价格，并按前收重算涨跌额 |
| 铜价 | [长江有色](https://m.ccmn.cn/) 现货 1#铜 + [Yahoo Finance](https://finance.yahoo.com/) / Gold API COMEX 铜 | 每天定时抓取；长江现货为主，COMEX 作为国际参考；手动刷新通过长江有色 JSONP 和 Gold API 更新价格 |
| 陕西油价 | 60s API `/v2/fuel-price?region=陕西` + [搜油价陕西历史](https://www.soyoujia.cn/shaanxi/lishi) | 取陕西 92/95/98 号汽油和 0 号柴油；和上一调价周期做比较，得到相较前一日的增减；同时保留下次调价提示 |
| 汇率 | 60s API `/v3/exchange-rate?base=CNY`，v2 兼容 + [Frankfurter](https://api.frankfurter.app/) 前值 | 展示美元、欧元、英镑、日元、港币兑人民币；涨跌用前一交易日的历史汇率计算 |

- 60s 核心数据已迁移到 `/v3`（60s、微博、段子、金价、汇率）；资讯频道、油价等仍保留 v2 兼容层，因为 v3 未覆盖全部历史频道，或部分 v3 上游本身会 502/空结果。
- 资讯频道、金价、油价、汇率会在 60s 主站和公开镜像之间回退，避免单个实例限流；v2 镜像用 `SIXTY_CHANNEL_API_BASES` 覆盖，v3 镜像用 `SIXTY_V3_API_BASES` 覆盖。
- 60s v3 官方公共实例目前常有 Cloudflare/严格限流；自动抓取优先使用公开 v3 镜像（如 zellon），长期最好自建 60s API。
- 60s 静态模块路径已随上游迁到 `src/v2/modules`；raw 失败时会再试 jsDelivr，随机池仍缺失时回退最近一份历史存档，避免一次 403 导致整页空白。
- 单个 RSS / 频道 / 股票源失败只跳过自己，不再中断整期日报；36kr RSS 的 XML 解析错误也按单源失败处理。
- Pages 部署遇到 `No artifacts named "github-pages"` 这类短暂竞争时，会等待后重试一次。
- 抓取时会检查日期、条数，和 60 秒正文做相似标题去重。
- 国外新闻目前是中文国际新闻，不做机器翻译；后续可以再加。
- 只用公开接口，不绕过登录、验证码或反爬限制。
- 仅个人阅读，保留来源和原文链接；如果要公开分发，请重新评估各信源的使用条款。

## 技术结构

```text
60s API / 公共镜像 / Hacker News / 百度历史 / 腾讯天气 / Bing / RSS / NewsNow / 微博 / 段子 / 金价网
                  ↓
    scripts/fetch_issue.py（Python 标准库）
                  ↓
   public/data/latest.json
   public/data/archive/YYYY-MM-DD.json
                  ↓
    React + Vite + PWA（早报/资讯/轻松/生活/更多）
                  ↓
        GitHub Pages
                  ↓
   scripts/notify.py → Server酱 → 微信

scripts/fetch_issue.py → public/data/light.json + public/data/archive/light/日期.json（每日多批随机池）
浏览器 ── 轻松页「换一条 / 换一批」──→ 当前日期的随机池（本地轮换，不请求 60s API）
```

- 前端：React 19、Vite 7、TypeScript、`vite-plugin-pwa`
- 抓取：Python 3.12，仅用标准库
- 定时：GitHub Actions，每天 03:50（Asia/Shanghai）启动并等待当天内容
- 部署：GitHub Pages，HTTPS，PWA 可安装
- 推送：Server酱 Turbo
- 数据：仓库内 JSON，不用数据库
- 不采集个人信息；页面加了 `noindex`，不会被搜索引擎主动收录

## 首次上线

### 1. 建仓库

在 GitHub 建一个公开仓库，建议名字 `Turtle60s`。

这个项目目录已经有一个本地 `main` 分支的初始提交。建好空仓库后，绑定远程并推送：

```bash
cd Turtle60s
git remote add origin https://github.com/你的用户名/Turtle60s.git
git push -u origin main
```

如果拿到的是不带 `.git` 的副本，再补上：

```bash
git init -b main
git add .
git commit -m "feat: initial Turtle60s"
```

GitHub 不再接受账号密码作为 Git 密码；如果本地还没登录，可以用 `gh auth login`（浏览器授权）或 Personal Access Token。

仓库公开是 GitHub Pages 免费方案的前提。页面是“公开只读”的，但包含 `noindex`。

### 2. 打开 Pages

仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。

然后推送一次，或手动运行一次 workflow，确认 Actions 能构建并部署。

### 3. 配置 Server酱

1. 打开 [Server酱 Turbo](https://sct.ftqq.com/)，用微信扫码登录。
2. 在 SendKey 页面复制以 `SCT` 开头的 SendKey。
3. 仓库 **Settings → Secrets and variables → Actions → New repository secret**：
   - Name: `SERVERCHAN_SENDKEY`
   - Value: 你的 SendKey

不需要把 SendKey 写进代码或聊天记录。Server酱 Turbo 免费额度是每天 5 条，本项目每天只发 1 条。

### 4. 可选变量

默认按 GitHub 账号 `Kimoji798`、仓库名 `Turtle60s` 配置：

- `VITE_BASE_PATH` = `/Turtle60s/`
- `SITE_URL` = `https://kimoji798.github.io/Turtle60s/`

如果仓库名或域名不同，在 **Settings → Secrets and variables → Actions → Variables** 里覆盖：

- `VITE_BASE_PATH`：页面路径，例如仓库名为 `Turtle60s` 时是 `/Turtle60s/`；绑定根域名时设为 `/`
- `SITE_URL`：微信推送里的链接，例如 `https://turtle60s.example.com/`

### 5. 手机安装

用 iPhone 的 **Safari** 打开：

```text
https://你的用户名.github.io/Turtle60s/
```

点底部 **分享 → 添加到主屏幕 → 添加**。以后直接从主屏幕图标进入。

- 微信里的链接用于收到提醒后查看；
- 如果从微信内点击，想安装到主屏幕，要先在右上角「···」→「在浏览器打开」，再用 Safari 安装；
- 页面会缓存最近一期，离线也能打开；
- 页面打开时会自动检查更新。

“往期”功能从上线当天开始逐日积累，不会伪造历史数据。

## 本地运行

要求：Node.js ≥ 22、pnpm 11.28.5、Python ≥ 3.12。

```bash
pnpm install
pnpm dev
```

开发地址通常是：

```text
http://127.0.0.1:5273/Turtle60s/
```

抓数据并检查：

```bash
pnpm data:once
pnpm test:data
pnpm notify:dry
```

构建并本地预览 PWA：

```bash
pnpm build
pnpm preview
```

预览地址：

```text
http://127.0.0.1:4173/Turtle60s/
```

PWA 的 Service Worker 只在构建后的预览/线上环境生效，开发模式下不用它判断离线能力。

数据测试覆盖日期校验、标题去重、来源备用、通知文案和 Server酱 HTTP 表单提交等，全部可离线运行；Server酱部分使用本地 mock 端点，不会真的发消息。

## 每天自动做什么

`.github/workflows/pages.yml`：

- `schedule: "50 19 * * *"`（UTC）= 北京时间每天 03:50 启动；GitHub Actions 的 schedule 最近常延迟数小时，所以提前启动，让已有的等待逻辑吸收延迟；
- 等当天 60 秒内容，最多等待 350 分钟；
- 更新数据、提交到仓库、构建并部署 GitHub Pages；
- 部署完成后，不早于 07:00 发送 Server酱；
- 每天 03:50 的源早更新时页面可以先上线，微信等到 7 点再发；
- 源晚更新时，消息在内容出现后补发；
- 手动 `Run workflow` 可以选择是否发测试推送，默认不发。

数据由机器人提交，每天一期一份 JSON；GitHub 免费套餐对公开仓库 Actions 不限分钟数，本项目每天只需要一次几分钟的任务（源晚更新时运行时间会长一些）。

## 文件结构

```text
Turtle60s/
├─ .github/workflows/pages.yml
├─ public/
│  ├─ data/
│  │  ├─ latest.json
│  │  ├─ light.json
│  │  └─ archive/
│  │     ├─ YYYY-MM-DD.json
│  │     └─ light/YYYY-MM-DD.json
│  ├─ icons/
│  ├─ favicon.png
│  ├─ icon.jpeg
│  └─ robots.txt
├─ scripts/
│  ├─ fetch_issue.py
│  ├─ notify.py
│  ├─ test_pipeline.py
│  ├─ chemistry_pool.json
│  └─ fallback_jokes.json
├─ src/
│  ├─ App.tsx
│  ├─ components/
│  ├─ lib/
│  ├─ pages/
│  ├─ styles.css
│  └─ types.ts
├─ package.json
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml
├─ vite.config.ts
└─ README.md
```

## 已知边界

- 60s 源不是固定时间更新；7 点推送只能是“7 点前已更新时”，否则顺延。这是当前上游的客观情况。
- GitHub Actions 的 `schedule` 有启动延迟，偶尔会晚几分钟。
- 如果到 09:40 仍没有当天内容，当天不会推送，页面保留最近一期。偶发的极端晚更新需要之后再加第二班补抓。
- 微博接口偶发不可用，页面会显示热榜暂时没有拿到，不影响 60 秒和其他栏目。
- 轻松页随机池每天定时由 Actions 预抓多批；浏览器点击只在本地轮换，不再依赖浏览器到 60s API 的网络。随机池里的图片、音频外链（PubChem、唱鸭）仍可能需要网络。往期页面读取 `archive/light/日期.json`；「换一批」切换预抓批次，因部分源（听一首、颜色、化学）不能在浏览器直连，未做每次点击实时重抓。
- 化学来源改为 PubChem 常见化合物池；「听一首」仍来自唱鸭，个别时候可能拿不到。随机池不写入当天日报 JSON。
- 随机内容不会进入 Server酱 推送；推送仍然只发每天固定的一期。Server酱 默认微信服务号通道的卡片只显示标题，正文需要点开。
- 「生活」页的天气是每天早晨的抓取快照，不是实时刷新；页面会显示天气源的更新时间。天气、历史、壁纸和一言都来自公开内容源，个别源不可用时会显示空状态。
- 资讯频道里的小红书、懂车帝、猫眼实时榜目前上游接口不稳定，会先显示「今天暂缺」；其余频道失败也会单独显示空状态，不阻塞其他内容。
- 资讯、金价、银价、铜价、油价、汇率只在网页展示，暂不加入 Server酱 推送。
- 铜价以长江现货 1#铜为主，COMEX 铜是参考项；往期列表从上线当天开始积累，目前往期期数较少，卡片会自动显示已有期数（最多 3 期）；农历和其他更长尾的热榜还没有加入，待以后选定栏目再接。
- 页面是静态公开可读的，不含私密数据；不要把 SendKey 填进仓库文件。
- 段子由 60s 段子接口提供，失败时轮换本地段子库；如遇内容不合适可以直接改 `scripts/fallback_jokes.json` 或加过滤。
- 这个项目只给自己用，不用于商业转载。

## 核查资料

- [60s API 项目](https://github.com/vikiboss/60s)
- [60s 官方静态数据仓库](https://github.com/vikiboss/60s-static-host)
- [Server酱 SendKey 文档](https://sct.ftqq.com/docs/getting-started/sendkey/)
- [中国新闻网 RSS](https://www.chinanews.com/rss/rss2.html)
- [参考消息](https://www.cankaoxiaoxi.com/)
