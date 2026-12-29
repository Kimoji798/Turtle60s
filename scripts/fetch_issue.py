#!/usr/bin/env python3
"""Fetch one morning issue of Turtle60s and write the static data files.

The script deliberately waits for the current day's 60s digest: the upstream
project normally updates in the morning, but the exact time moves around.  A
push must never claim that yesterday's digest is today's.
"""

from __future__ import annotations

import argparse
import colorsys
import concurrent.futures
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "public" / "data"
ARCHIVE_DIR = DATA_DIR / "archive"
ARCHIVE_LIGHT_DIR = ARCHIVE_DIR / "light"
LATEST_FILE = DATA_DIR / "latest.json"
ARCHIVE_INDEX = ARCHIVE_DIR / "index.json"
JOKES_FILE = Path(__file__).resolve().parent / "fallback_jokes.json"

TZ = ZoneInfo("Asia/Shanghai")
USER_AGENT = "Turtle60s/1.0 (+https://github.com/Kimoji798/Turtle60s)"
WEEKDAYS = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]

API_BASE = os.environ.get("SIXTY_API_BASE", "https://60s.viki.moe").rstrip("/")
CHANNEL_API_BASES = tuple(
    dict.fromkeys(
        base.strip().rstrip("/")
        for base in os.environ.get(
            "SIXTY_CHANNEL_API_BASES",
            f"{API_BASE},https://60s.crystelf.top,https://60s.zellon.top,https://60s.okbaike.com",
        ).split(",")
        if base.strip()
    )
)
V3_API_BASES = tuple(
    dict.fromkeys(
        base.strip().rstrip("/")
        for base in os.environ.get(
            "SIXTY_V3_API_BASES",
            "https://60s.zellon.top,https://60s.viki.moe,https://60s.crystelf.top,https://60s.okbaike.com",
        ).split(",")
        if base.strip()
    )
)
RAW_60S_BASE = os.environ.get(
    "SIXTY_RAW_BASE",
    "https://raw.githubusercontent.com/vikiboss/60s-static-host/main/static/60s",
).rstrip("/")
RAW_60S_MIRROR_BASE = os.environ.get(
    "SIXTY_RAW_MIRROR_BASE",
    "https://cdn.jsdelivr.net/gh/vikiboss/60s-static-host@main/static/60s",
).rstrip("/")
NEWSNOW_BASE = os.environ.get("NEWSNOW_BASE", "https://newsnow.busiyi.world").rstrip("/")
BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
WEIBO_BOARD_URL = "https://s.weibo.com/top/summary?cate="
WEIBO_BOARD_COOKIE = (
    "WEIBOCN_FROM=1110006030; "
    "SUB=_2AkMe1h3tf8NxqwFRmvsXxG7ia4h2wwrEieKoiuw2JRM3HRl-yT9kqnc9tRB6NVYzAmxCM1izZSWe9-xcPQmmL_NGEnIl; "
    "SUBP=0033WrSXqPxfM72-Ws9jqgMF55529P9D9WhR9EPgz3BDPWy-YHwFuiIb; "
    "MLOGIN=0; _T_WM=38152265571; XSRF-TOKEN=86baeb"
)
DOUYIN_ENTERTAINMENT_URL = (
    "https://so-landing.douyin.com/aweme/v1/hot/search/list/"
    "?aid=581610&detail_list=1&board_type=2&board_sub_type=2"
    "&need_board_tab=false&need_covid_tab=false&version_code=32.3.0"
)
BILIBILI_ENTERTAINMENT_URL = (
    "https://api.bilibili.com/x/web-interface/ranking/v2?rid=5&type=all&period=3"
)
GITHUB_TRENDING_URL = "https://github.com/trending?since=daily"
HUPU_HOT_URL = "https://bbs.hupu.com/all-gambia"
STOCK_QUOTES_URL = (
    "https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&secids="
    "1.000001,0.399001,0.399006,1.000300,1.000905,"
    "100.HSI,100.DJIA,100.NDX,100.SPX,100.N225,"
    "100.FTSE,100.GDAXI,100.FCHI,100.KS11,100.SENSEX"
    "&fields=f2,f3,f4,f12,f13,f14"
)
STOCK_GLOBAL_META = {
    "HSI": ("港股", "^HSI"),
    "DJIA": ("美股", "^DJI"),
    "NDX": ("美股", "^NDX"),
    "SPX": ("美股", "^GSPC"),
    "N225": ("日股", "^N225"),
    "FTSE": ("欧股", "^FTSE"),
    "GDAXI": ("欧股", "^GDAXI"),
    "FCHI": ("欧股", "^FCHI"),
    "KS11": ("亚太", "^KS11"),
    "SENSEX": ("亚太", "^BSESN"),
}
STOCK_NAME_OVERRIDES = {"NDX": "纳斯达克100"}
MAOYAN_GLOBAL_URL = "https://piaofang.maoyan.com/i/globalBox/historyRank"
BAIDU_HISTORY_BASE = "https://baike.baidu.com/cms/home/eventsOnHistory"
BING_IMAGE_API = "https://global.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&setmkt=zh-cn"
OIL_REGION = "陕西"
OIL_HISTORY_URL = "https://www.soyoujia.cn/shaanxi/lishi"
FX_CURRENCIES = (
    ("USD", "美元", 1),
    ("EUR", "欧元", 1),
    ("GBP", "英镑", 1),
    ("JPY", "日元", 100),
    ("HKD", "港币", 1),
)
FRANKFURTER_BASE = "https://api.frankfurter.app"
CCMN_COPPER_URL = (
    "https://m.ccmn.cn/mhangqing/getCorpStmarketPriceList"
    "?marketVmid=40288092327140f601327141c0560001"
)
YAHOO_COPPER_URL = "https://query1.finance.yahoo.com/v8/finance/chart/HG=F?interval=1d&range=2d"
HITOKOTO_RAW_URL = (
    "https://raw.githubusercontent.com/vikiboss/60s/main/src/v2/modules/hitokoto/hitokoto.json"
)
HITOKOTO_MIRROR_URL = (
    "https://cdn.jsdelivr.net/gh/vikiboss/60s@main/src/v2/modules/hitokoto/hitokoto.json"
)
SIXTY_MODULE_BASE = "https://raw.githubusercontent.com/vikiboss/60s/main/src/v2/modules"
SIXTY_MODULE_MIRROR_BASE = "https://cdn.jsdelivr.net/gh/vikiboss/60s@main/src/v2/modules"
V50_POOL_URL = "https://raw.githubusercontent.com/vikiboss/v50/main/static/v50.json"
V50_POOL_MIRROR_URL = "https://cdn.jsdelivr.net/gh/vikiboss/v50@main/static/v50.json"
TENCENT_WEATHER_API = "https://i.news.qq.com/weather/common"
OPEN_METEO_WEATHER_API = "https://api.open-meteo.com/v1/forecast"
WEATHER_FORECAST_DAYS = 5
WEATHER_WEEKDAYS = ("周一", "周二", "周三", "周四", "周五", "周六", "周日")
WEATHER_CODE_LABELS = {
    0: "晴",
    1: "晴间多云",
    2: "多云",
    3: "阴",
    45: "雾",
    48: "雾凇",
    51: "小毛毛雨",
    53: "毛毛雨",
    55: "大毛毛雨",
    56: "冻毛毛雨",
    57: "强冻毛毛雨",
    61: "小雨",
    63: "中雨",
    65: "大雨",
    66: "冻雨",
    67: "强冻雨",
    71: "小雪",
    73: "中雪",
    75: "大雪",
    77: "雪粒",
    80: "阵雨",
    81: "强阵雨",
    82: "暴雨",
    85: "阵雪",
    86: "强阵雪",
    95: "雷雨",
    96: "雷雨伴冰雹",
    99: "强雷雨伴冰雹",
}
WEATHER_CITIES = (
    {"name": "西安", "province": "陕西省", "city": "西安市", "county": "", "latitude": 34.3416, "longitude": 108.9398},
    {"name": "汉中", "province": "陕西省", "city": "汉中市", "county": "", "latitude": 33.0676, "longitude": 107.0238},
    {"name": "绥德", "province": "陕西省", "city": "榆林市", "county": "绥德县", "latitude": 37.5077, "longitude": 110.26},
)
LIGHT_POOL_FILE = DATA_DIR / "light.json"
CHEMISTRY_POOL_FILE = Path(__file__).resolve().parent / "chemistry_pool.json"
LIGHT_POOL_SIZE = 10
LIGHT_DAILY_POOL_SIZE = 50
CHANGYA_DAILY_POOL_SIZE = 25
CHANGYA_SEEDS = (
    "7o62vihNpccBDyDPv",
    "7onVzoWsr2m12T3Jn",
    "9o73vLjV8gBVXsaTK",
    "bop2h0lm9HqkTZk5l",
    "foh3CeIN82Vq2V1g8",
    "fop3CRU0CDDRVZyRv",
    "Io82fiEPMZXca3L2h",
    "jov3lixipX1myTZJ8",
    "Ko-3CFC4SwwgPVkad",
    "Koj3bFjg9iTHHFVwp",
    "OoC38kEclV2PHPw08",
    "QoM37qUJxRJg5ZR5U",
    "roz2SJYV8oy0sNHPl",
    "SoO36F74v12acJg5z",
    "SoQJ9cKu61FJ1Vwc7",
    "Soz3xRz1f230H3ws6",
    "toGZlBfZbukck2sHb",
    "WoENz0IiQVX1PLJs7",
)
COLOR_SEEDS = (
    ("松绿", "#1F6F5C"),
    ("珊瑚", "#D86A4A"),
    ("琥珀", "#C58B3C"),
    ("月白", "#DCE7E8"),
    ("黛蓝", "#2F4F6F"),
    ("朱砂", "#B83B3B"),
    ("竹青", "#5F8A5A"),
    ("杏黄", "#E7A93A"),
    ("藕荷", "#B784A7"),
    ("青瓷", "#A8C9B8"),
    ("苍蓝", "#3A6EA5"),
    ("雪青", "#D8CFE6"),
    ("秋香", "#8A8B3A"),
    ("胡桃", "#6B4F3A"),
    ("烟灰", "#7A7F7C"),
    ("暮紫", "#6F5B8C"),
    ("蜜桃", "#F2B5A0"),
    ("墨黑", "#202724"),
    ("象牙", "#F3EBDD"),
    ("胭脂", "#A94D35"),
)

TAG_RE = re.compile(r"<[^>]+>")
SPACE_RE = re.compile(r"\s+")
TITLE_PREFIX_RE = re.compile(
    r"^(?:视频|图集|快讯|最新|独家|外媒|直播)[:：｜|]\s*",
    flags=re.IGNORECASE,
)
URL_RE = re.compile(r"^https?://", re.IGNORECASE)

API_BACKOFF_UNTIL: dt.datetime | None = None


@dataclass(frozen=True)
class FeedSpec:
    key: str
    label: str
    url: str
    categories: frozenset[str] | None = None


MENU = {
    "domestic": (
        FeedSpec(
            "chinanews-domestic",
            "中国新闻网",
            "https://www.chinanews.com.cn/rss/scroll-news.xml",
            frozenset({"gn", "cj"}),
        ),
        FeedSpec(
            "jiemian",
            "界面新闻",
            "https://a.jiemian.com/index.php?m=article&a=rss",
        ),
    ),
    "international": (
        FeedSpec(
            "chinanews-world",
            "中国新闻网·国际",
            "https://www.chinanews.com.cn/rss/world.xml",
            frozenset({"gj"}),
        ),
    ),
}


def local_now() -> dt.datetime:
    return dt.datetime.now(TZ)


def iso(value: dt.datetime | None) -> str | None:
    if value is None:
        return None
    return value.astimezone(TZ).isoformat(timespec="seconds")


def now_iso() -> str:
    return iso(local_now()) or ""


def clean_text(value: object) -> str:
    if value is None:
        return ""
    text = html.unescape(str(value))
    text = re.sub(r"<script\b.*?</script>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<style\b.*?</style>", " ", text, flags=re.DOTALL | re.IGNORECASE)
    text = TAG_RE.sub(" ", text)
    text = html.unescape(text)
    text = text.replace("\u00a0", " ")
    return SPACE_RE.sub(" ", text).strip()


def clean_inline(value: object) -> str:
    if value is None:
        return ""
    text = html.unescape(str(value))
    text = TAG_RE.sub("", text)
    text = html.unescape(text)
    return SPACE_RE.sub(" ", text).strip()


def truncate(value: str, limit: int) -> str:
    value = value.strip()
    if len(value) <= limit:
        return value
    return value[: limit - 1].rstrip() + "…"


def parse_url(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip()
    if not URL_RE.match(value):
        return None
    return value


def parse_rss_time(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    try:
        parsed = parsedate_to_datetime(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(TZ)
    except (TypeError, ValueError, OverflowError):
        pass
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(TZ)
    except (TypeError, ValueError):
        return None


def parse_source_time(value: object) -> dt.datetime | None:
    if not isinstance(value, str):
        return None
    value = value.strip()
    for pattern in ("%Y/%m/%d %H:%M", "%Y-%m-%d %H:%M", "%Y/%m/%d %H:%M:%S"):
        try:
            return dt.datetime.strptime(value, pattern).replace(tzinfo=TZ)
        except ValueError:
            continue
    return None


def weekday_for(target: dt.date) -> str:
    return WEEKDAYS[target.weekday()]


def http_get(
    url: str,
    *,
    accept: str = "*/*",
    timeout: int = 20,
    retries: int = 1,
    retry_delay: float = 2.0,
    headers: dict[str, str] | None = None,
) -> bytes:
    request_headers = {
        "User-Agent": USER_AGENT,
        "Accept": accept,
    }
    request_headers.update(headers or {})

    last_error: Exception | None = None
    for attempt in range(retries + 1):
        try:
            request = urllib.request.Request(url, headers=request_headers)
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            last_error = error
            if error.code == 404 or attempt >= retries:
                raise
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            last_error = error
            if attempt >= retries:
                raise
        time.sleep(retry_delay * (attempt + 1))

    raise RuntimeError(f"请求失败：{last_error}")


def read_json(path: Path) -> object | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def atomic_write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    temp.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    os.replace(temp, path)


def normalize_60s(payload: dict, target: dt.date, fallback_source: str) -> dict | None:
    if not isinstance(payload, dict):
        return None

    # The v2 API wraps the record in {"data": ...}; v3 and the official static
    # host serve business data directly. Accept both shapes.
    nested = payload.get("data")
    data = nested if isinstance(nested, dict) else payload
    if data.get("date") != target.isoformat():
        return None

    news: list[str] = []
    for item in data.get("news") or []:
        if isinstance(item, dict):
            title = clean_text(item.get("title") or item.get("text"))
        else:
            title = clean_text(item)
        if title:
            news.append(title)
    if len(news) < 10:
        return None

    source_time = (
        parse_source_time(data.get("updated"))
        or parse_source_time(data.get("created"))
    )
    if source_time is not None:
        if source_time.date() != target:
            source_time = None

    created_at = (
        data.get("updatedAt")
        or data.get("updated_at")
        or data.get("createdAt")
        or data.get("created_at")
    )
    if source_time is None and isinstance(created_at, (int, float)):
        source_time = dt.datetime.fromtimestamp(created_at / 1000, tz=dt.timezone.utc).astimezone(TZ)
        if source_time.date() != target:
            source_time = None

    label = source_time.strftime("%H:%M") if source_time else None

    return {
        "date": target.isoformat(),
        "digest": news,
        "weekday": clean_text(data.get("dayOfWeek") or data.get("day_of_week")) or weekday_for(target),
        "lunar": clean_text(data.get("lunarDate") or data.get("lunar_date")),
        "image": parse_url(data.get("image")) or parse_url(data.get("cover")),
        "source_updated_at": iso(source_time),
        "source_updated_label": label,
        "source_status": "ok",
        "source_detail": fallback_source,
        "tip": clean_text(data.get("tip")),
    }


def fetch_60s(target: dt.date) -> dict | None:
    """Return today's digest; v3 mirrors first, then v2/static fallbacks."""

    global API_BACKOFF_UNTIL

    for base in V3_API_BASES:
        try:
            parsed = fetch_sixty_v3("60s", bases=(base,), timeout=15)
            digest = normalize_60s(parsed, target, f"60s API v3 · {base}")
            if digest is not None:
                return digest
            print(f"60s API v3 返回的数据还不是今天这一期（{base}）。", flush=True)
        except (
            RuntimeError,
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"60s API v3 暂时不可用（{type(error).__name__}）：{base}", flush=True)

    if API_BACKOFF_UNTIL is None or local_now() >= API_BACKOFF_UNTIL:
        try:
            parsed = fetch_sixty_data("60s", timeout=15)
            digest = normalize_60s(parsed, target, "60s API v2")
            if digest is not None:
                return digest
            print("60s API v2 返回的数据还不是今天这一期，继续等待。", flush=True)
        except (
            RuntimeError,
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"60s API v2 暂时不可用（{type(error).__name__}），改查官方静态数据。", flush=True)
            API_BACKOFF_UNTIL = local_now() + dt.timedelta(minutes=10)

    parsed = None
    for raw_url in dict.fromkeys(
        f"{base}/{target.isoformat()}.json"
        for base in (RAW_60S_BASE, RAW_60S_MIRROR_BASE)
    ):
        try:
            raw = http_get(
                raw_url,
                accept="application/json",
                timeout=15,
                retries=0,
                headers={"Cache-Control": "no-cache"},
            )
            parsed = json.loads(raw.decode("utf-8-sig"))
            break
        except urllib.error.HTTPError as error:
            if error.code != 404:
                print(f"60s 静态数据暂时不可用（HTTP {error.code}）：{raw_url}", flush=True)
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            print(f"60s 静态数据暂时不可用（{type(error).__name__}）：{raw_url}", flush=True)
    if parsed is None:
        return None

    digest = normalize_60s(parsed, target, "60s 官方静态数据")
    if digest is None:
        return None
    digest["source_status"] = "fallback"
    digest["weekday"] = weekday_for(target)
    digest["lunar"] = ""
    return digest


def wait_for_digest(
    target: dt.date,
    *,
    max_wait_minutes: int,
    poll_seconds: int,
    wait_until: str | None,
) -> dict:
    if wait_until:
        wait_hour, wait_minute = (int(part) for part in wait_until.split(":"))
        wait_at = dt.datetime.combine(
            target,
            dt.time(wait_hour, wait_minute),
            tzinfo=TZ,
        )
        while local_now() < wait_at:
            remaining = (wait_at - local_now()).total_seconds()
            time.sleep(min(30, max(remaining, 1)))

    deadline = local_now() + dt.timedelta(minutes=max(0, max_wait_minutes))
    attempt = 0

    while True:
        attempt += 1
        digest = fetch_60s(target)
        if digest is not None:
            print(
                f"已取到 {target.isoformat()} 的 60 秒内容"
                f"（{len(digest['digest'])} 条，来源时间 {digest['source_updated_label'] or '未知'}）。",
                flush=True,
            )
            return digest

        now = local_now()
        if now >= deadline:
            raise SystemExit(
                f"等待到 {now.strftime('%H:%M')}，仍未拿到 {target.isoformat()} 的 60 秒内容。"
            )

        remaining = (deadline - now).total_seconds()
        sleep_for = min(max(1, poll_seconds), max(1, int(remaining)))
        print(
            f"第 {attempt} 次检查：今天的 60 秒还没更新，"
            f"{sleep_for // 60} 分钟后继续。",
            flush=True,
        )
        time.sleep(sleep_for)


def fetch_weibo() -> list[dict]:
    try:
        v3 = fetch_sixty_v3("weibo", timeout=15)
        if isinstance(v3, list):
            items: list[dict] = []
            for entry in v3:
                if not isinstance(entry, dict):
                    continue
                title = clean_text(entry.get("title"))
                if not title:
                    continue
                link = parse_url(entry.get("url") or entry.get("link"))
                if not link:
                    link = "https://s.weibo.com/weibo?q=" + urllib.parse.quote(title)
                items.append({"title": title, "url": link, "hotValue": None})
                if len(items) >= 10:
                    break
            if len(items) >= 5:
                return items
    except (
        RuntimeError,
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
    ) as error:
        print(f"60s 微博 v3 接口不可用（{type(error).__name__}），尝试 v2。", flush=True)

    raw = http_get(
        f"{API_BASE}/v2/weibo",
        accept="application/json",
        timeout=15,
        retries=1,
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, list):
        raise ValueError("微博接口返回格式不正确")

    items: list[dict] = []
    for entry in data:
        if not isinstance(entry, dict):
            continue
        title = clean_text(entry.get("title"))
        if not title:
            continue
        link = parse_url(entry.get("link") or entry.get("url"))
        if not link:
            link = "https://s.weibo.com/weibo?q=" + urllib.parse.quote(title)
        hot_value = entry.get("hot_value")
        if isinstance(hot_value, (int, float)):
            hot = int(hot_value)
        elif isinstance(hot_value, str) and hot_value.isdigit():
            hot = int(hot_value)
        else:
            hot = None
        items.append({"title": title, "url": link, "hotValue": hot})
        if len(items) >= 10:
            break

    if len(items) < 5:
        raise ValueError("微博热榜条数过少")
    return items


def read_joke_pool() -> list[str]:
    payload = read_json(JOKES_FILE)
    if isinstance(payload, list):
        return [clean_text(item) for item in payload if clean_text(item)]
    return []


def fallback_joke(target: dt.date, previous: str | None) -> dict:
    pool = read_joke_pool()
    if not pool:
        return {"text": "今天也要带着好心情出门。", "source": "本地精选"}

    start = target.toordinal() % len(pool)
    for offset in range(len(pool)):
        candidate = pool[(start + offset) % len(pool)]
        if candidate != previous:
            return {"text": candidate, "source": "本地精选"}
    return {"text": pool[start], "source": "本地精选"}


def fetch_joke(target: dt.date, previous: str | None) -> tuple[dict, str]:
    try:
        v3 = fetch_sixty_v3("duanzi", timeout=15)
        if isinstance(v3, dict):
            text = clean_text(v3.get("text"))
            if text and text != previous:
                return {"text": text, "source": "60s 段子"}, "ok"
    except (
        RuntimeError,
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
    ) as error:
        print(f"段子 v3 接口不可用（{type(error).__name__}），尝试 v2。", flush=True)
    try:
        raw = http_get(
            f"{API_BASE}/v2/duanzi",
            accept="application/json",
            timeout=15,
            retries=1,
        )
        payload = json.loads(raw.decode("utf-8-sig"))
        data = payload.get("data") if isinstance(payload, dict) else None
        text = clean_text(data.get("duanzi") if isinstance(data, dict) else "")
        if text and text != previous:
            return {"text": text, "source": "60s 段子"}, "ok"
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
        print(f"段子接口暂时不可用（{type(error).__name__}），使用本地精选。", flush=True)

    return fallback_joke(target, previous), "fallback"


def try_int(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, str):
        try:
            return int(float(value.strip()))
        except ValueError:
            return None
    return None


def normalize_history_payload(payload: object, target: dt.date) -> dict | None:
    if not isinstance(payload, dict):
        return None

    month = payload.get(f"{target.month:02d}") or payload.get(str(target.month))
    if not isinstance(month, dict):
        return None

    rows = month.get(f"{target.month:02d}{target.day:02d}")
    if not isinstance(rows, list):
        return None

    items: list[dict] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = clean_inline(row.get("title"))
        year = clean_text(row.get("year"))
        if not title or not year:
            continue
        description = clean_text(row.get("desc"))
        link = parse_url(row.get("link"))
        items.append(
            {
                "title": title,
                "year": year,
                "description": description,
                "eventType": clean_text(row.get("type")) or "event",
                "link": link,
            }
        )

    if not items:
        return None

    def sort_year(item: dict) -> int:
        value = str(item.get("year") or "")
        return int(value) if value.lstrip("-").isdigit() else 0

    items.sort(key=sort_year)
    return {"date": f"{target.month}-{target.day}", "items": items}


def fetch_history(target: dt.date) -> tuple[dict | None, str]:
    url = f"{BAIDU_HISTORY_BASE}/{target.month:02d}.json"
    try:
        raw = http_get(
            url,
            accept="application/json",
            timeout=25,
            retries=1,
            headers={
                "User-Agent": BROWSER_USER_AGENT,
                "Referer": "https://baike.baidu.com/",
            },
        )
        payload = json.loads(raw.decode("utf-8-sig"))
        data = normalize_history_payload(payload, target)
        if data is None:
            raise ValueError("历史上的今天返回格式不正确")
        return data, "ok"
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
        print(f"历史上的今天接口不可用（{type(error).__name__}）。", flush=True)
        return None, "error"


def normalize_bing_payload(payload: object) -> dict | None:
    if not isinstance(payload, dict):
        return None
    images = payload.get("images")
    if not isinstance(images, list) or not images:
        return None

    image = images[0]
    if not isinstance(image, dict):
        return None

    urlbase = image.get("urlbase")
    if not isinstance(urlbase, str) or not urlbase.startswith("/th?"):
        return None

    title = clean_text(image.get("title")) or "必应每日壁纸"
    cover = parse_url(f"https://bing.com{urlbase}_1920x1080.jpg")
    cover_4k = parse_url(f"https://bing.com{urlbase}_UHD.jpg")
    copyright_text = clean_text(image.get("copyright"))
    if not cover:
        return None

    return {
        "title": title,
        "headline": title,
        "description": "",
        "cover": cover,
        "cover4k": cover_4k,
        "copyright": copyright_text,
    }


def fetch_bing() -> tuple[dict | None, str]:
    try:
        raw = http_get(
            BING_IMAGE_API,
            accept="application/json",
            timeout=25,
            retries=1,
            headers={
                "User-Agent": BROWSER_USER_AGENT,
                "Accept-Language": "zh-CN,zh;q=0.9",
            },
        )
        payload = json.loads(raw.decode("utf-8-sig"))
        data = normalize_bing_payload(payload)
        if data is None:
            raise ValueError("必应壁纸返回格式不正确")
        return data, "ok"
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
        print(f"必应每日壁纸接口不可用（{type(error).__name__}）。", flush=True)
        return None, "error"


def normalize_hitokoto_payload(
    payload: object,
    target: dt.date,
    previous_text: str | None,
) -> dict | None:
    if not isinstance(payload, list):
        return None

    quotes = [clean_text(item) for item in payload if clean_text(item)]
    if not quotes:
        return None

    start = target.toordinal() % len(quotes)
    for offset in range(len(quotes)):
        index = (start + offset) % len(quotes)
        text = quotes[index]
        if text != previous_text:
            return {"text": text, "index": index}
    return {"text": quotes[start], "index": start}


def fetch_hitokoto(target: dt.date, previous_text: str | None) -> tuple[dict | None, str]:
    for url in dict.fromkeys((HITOKOTO_RAW_URL, HITOKOTO_MIRROR_URL)):
        try:
            raw = http_get(
                url,
                accept="application/json",
                timeout=30,
                retries=1,
            )
            payload = json.loads(raw.decode("utf-8-sig"))
            data = normalize_hitokoto_payload(payload, target, previous_text)
            if data is None:
                raise ValueError("每日一言返回格式不正确")
            return data, "ok"
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            print(f"每日一言接口不可用（{type(error).__name__}）：{url}", flush=True)
    return None, "error"


def format_weather_time(value: object) -> tuple[str | None, str | None]:
    if not isinstance(value, str):
        return None, None
    raw = value.strip()
    if len(raw) >= 12 and raw[:12].isdigit():
        try:
            parsed = dt.datetime.strptime(raw[:12], "%Y%m%d%H%M").replace(tzinfo=TZ)
            return parsed.strftime("%H:%M"), iso(parsed)
        except ValueError:
            pass
    return raw or None, None


def normalize_weather_payload(
    payload: object,
    city: dict[str, str],
    target: dt.date,
) -> dict | None:
    if not isinstance(payload, dict) or payload.get("status") != 200:
        return None
    data = payload.get("data")
    if not isinstance(data, dict):
        return None
    observe = data.get("observe")
    if not isinstance(observe, dict):
        return None

    forecast = data.get("forecast_24h")
    forecast_rows = forecast if isinstance(forecast, list) else []
    today_row = next(
        (
            row
            for row in forecast_rows
            if isinstance(row, dict) and row.get("time") == target.isoformat()
        ),
        forecast_rows[0] if forecast_rows and isinstance(forecast_rows[0], dict) else {},
    )

    temperature = try_int(observe.get("degree"))
    if temperature is None:
        return None

    updated_label, updated_at = format_weather_time(observe.get("update_time"))
    condition = clean_text(observe.get("weather")) or clean_text(observe.get("weather_short"))

    return {
        "name": city["name"],
        "location": f"{city['province']}{city['city']}{city['county']}".replace("省", "").replace("市", "").replace("县", ""),
        "condition": condition,
        "temperature": temperature,
        "high": try_int(today_row.get("max_degree")) if isinstance(today_row, dict) else None,
        "low": try_int(today_row.get("min_degree")) if isinstance(today_row, dict) else None,
        "humidity": try_int(observe.get("humidity")),
        "windDirection": clean_text(observe.get("wind_direction_name")),
        "windPower": clean_text(observe.get("wind_power")),
        "aqi": try_int(today_row.get("aqi")) if isinstance(today_row, dict) else None,
        "airQuality": clean_text(today_row.get("aqi_name")) if isinstance(today_row, dict) else "",
        "updated": updated_label,
        "updatedAt": updated_at,
    }


def normalize_weather_forecast(payload: object, target: dt.date) -> list[dict]:
    if not isinstance(payload, dict):
        return []
    daily = payload.get("daily")
    if not isinstance(daily, dict):
        return []
    times = daily.get("time")
    codes = daily.get("weather_code")
    highs = daily.get("temperature_2m_max")
    lows = daily.get("temperature_2m_min")
    if not all(isinstance(items, list) for items in (times, codes, highs, lows)):
        return []

    days: list[dict] = []
    for index, date_text in enumerate(times):
        try:
            day = dt.date.fromisoformat(str(date_text))
        except ValueError:
            continue
        if day <= target:
            continue
        if index >= len(codes) or index >= len(highs) or index >= len(lows):
            continue
        high = try_int(highs[index])
        low = try_int(lows[index])
        if high is None or low is None:
            continue
        code = try_int(codes[index])
        days.append(
            {
                "date": day.isoformat(),
                "weekday": WEATHER_WEEKDAYS[day.weekday()],
                "condition": WEATHER_CODE_LABELS.get(code, "多云"),
                "high": high,
                "low": low,
            }
        )
        if len(days) >= WEATHER_FORECAST_DAYS:
            break
    return days


def fetch_weather_forecast(city: dict, target: dt.date) -> list[dict]:
    params = {
        "latitude": city["latitude"],
        "longitude": city["longitude"],
        "daily": "weather_code,temperature_2m_max,temperature_2m_min",
        "timezone": "Asia/Shanghai",
        "forecast_days": WEATHER_FORECAST_DAYS + 1,
    }
    raw = http_get(
        f"{OPEN_METEO_WEATHER_API}?{urllib.parse.urlencode(params)}",
        accept="application/json",
        timeout=20,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    return normalize_weather_forecast(payload, target)


def fetch_weather(target: dt.date) -> tuple[list[dict], str]:
    cities: list[dict] = []
    for city in WEATHER_CITIES:
        params = {
            "source": "pc",
            "weather_type": "observe|forecast_24h",
            "province": city["province"],
            "city": city["city"],
        }
        if city["county"]:
            params["county"] = city["county"]

        try:
            raw = http_get(
                f"{TENCENT_WEATHER_API}?{urllib.parse.urlencode(params)}",
                accept="application/json",
                timeout=25,
                retries=1,
                headers={
                    "User-Agent": BROWSER_USER_AGENT,
                    "Referer": "https://news.qq.com/",
                },
            )
            payload = json.loads(raw.decode("utf-8-sig"))
            data = normalize_weather_payload(payload, city, target)
            if data is None:
                raise ValueError("天气数据返回格式不正确")
            try:
                forecast = fetch_weather_forecast(city, target)
                if forecast:
                    data["forecast"] = forecast
            except (
                urllib.error.HTTPError,
                urllib.error.URLError,
                TimeoutError,
                OSError,
                ValueError,
            ) as forecast_error:
                print(f"{city['name']}未来天气预报不可用（{type(forecast_error).__name__}）。", flush=True)
            cities.append(data)
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            print(f"{city['name']}天气接口不可用（{type(error).__name__}）。", flush=True)

    if len(cities) == len(WEATHER_CITIES):
        status = "ok"
    elif cities:
        status = "partial"
    else:
        status = "error"
    return cities, status


def pick_pool_indices(
    length: int,
    target: dt.date,
    salt: int,
    count: int = LIGHT_POOL_SIZE,
) -> list[int]:
    if length <= 0:
        return []
    start = (target.toordinal() * 37 + salt) % length
    return [(start + offset) % length for offset in range(min(count, length))]


def https_url(value: object) -> str | None:
    url = parse_url(value)
    if url is None:
        return None
    return f"https://{url[7:]}" if url.startswith("http://") else url


def format_changya_duration(value: object) -> str:
    seconds = try_int(value)
    if seconds is None or seconds < 0:
        return ""
    if seconds > 3600:
        seconds = int(seconds / 1000)
    return f"{seconds // 60}:{seconds % 60:02d}"


def normalize_changya_piece(item: object) -> dict | None:
    if not isinstance(item, dict):
        return None

    title = clean_inline(item.get("songName")) or "唱鸭随机翻唱"
    singer = clean_inline(item.get("artist"))
    nickname = clean_inline(item.get("nickname"))
    duration = format_changya_duration(item.get("audioDuration"))
    lyrics = [
        clean_text(line)
        for line in str(item.get("lyric") or "").splitlines()
        if clean_text(line)
    ][:4]
    audio_value = item.get("audioUrl") or item.get("originAudioUrl") or item.get("recordUrl")
    if isinstance(audio_value, str):
        audio_value = urllib.parse.unquote(audio_value)
    audio_url = https_url(audio_value)
    ugc_id = clean_inline(item.get("ugcId"))
    link = f"https://m.singduck.cn/user-piece/cont_{ugc_id}" if ugc_id else None

    meta = " · ".join(
        part
        for part in (
            f"翻唱：{nickname}" if nickname else "",
            f"时长 {duration}" if duration else "",
        )
        if part
    )

    light_item = {
        "category": "changya",
        "title": title,
        "body": f"原唱：{singer}" if singer else "随机翻唱",
        "meta": meta or None,
        "extra": "\n".join(lyrics) or None,
        "audioUrl": audio_url,
        "link": link,
        "linkLabel": "在线收听" if link else None,
    }
    return {key: value for key, value in light_item.items() if value is not None}


def fetch_changya_pool(
    target: dt.date,
    count: int = 5,
    exclude_keys: set[str] | None = None,
) -> list[dict]:
    pool: list[dict] = []
    seen: set[str] = set(exclude_keys or ())
    excluded = set(exclude_keys or ())
    start = target.toordinal() % len(CHANGYA_SEEDS)

    for offset in range(len(CHANGYA_SEEDS)):
        if len(pool) >= count:
            break
        seed = CHANGYA_SEEDS[(start + offset) % len(CHANGYA_SEEDS)]
        try:
            raw = http_get(
                f"https://m.singduck.cn/user-piece/cont_{seed}",
                accept="text/html",
                timeout=30,
                retries=1,
                headers={
                    "User-Agent": BROWSER_USER_AGENT,
                    "Referer": "https://m.singduck.cn/",
                },
            )
            html_text = raw.decode("utf-8", errors="replace")
            match = re.search(
                r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',
                html_text,
                re.DOTALL,
            )
            if not match:
                raise ValueError("唱鸭页面没有 NEXT_DATA")
            page = json.loads(match.group(1))
            pieces = (
                page.get("props", {}).get("pageProps", {}).get("pieces")
                if isinstance(page, dict)
                else None
            )
            if not isinstance(pieces, list):
                raise ValueError("唱鸭 pieces 格式不正确")
            indices = pick_pool_indices(
                len(pieces),
                target,
                97 + offset,
                count - len(pool),
            )
            for index in indices:
                item = normalize_changya_piece(pieces[index])
                if item is None:
                    continue
                key = str(item.get("link") or item.get("audioUrl") or item.get("title") or "")
                if key and key not in seen and key not in excluded:
                    seen.add(key)
                    pool.append(item)
                    if len(pool) >= count:
                        break
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"唱鸭页面取池失败（{type(error).__name__}）。", flush=True)

    return pool


def color_light_item(name: str, value: str) -> dict:
    raw = value.lstrip("#").upper()
    if len(raw) == 3:
        raw = "".join(char + char for char in raw)
    r = int(raw[0:2], 16)
    g = int(raw[2:4], 16)
    b = int(raw[4:6], 16)
    h, lightness, saturation = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    cr, cg, cb = colorsys.hls_to_rgb((h + 0.5) % 1.0, lightness, saturation)
    complementary = f"#{round(cr * 255):02X}{round(cg * 255):02X}{round(cb * 255):02X}"
    hex_value = f"#{raw}"

    return {
        "category": "color",
        "title": name,
        "body": hex_value,
        "meta": f"rgb({r}, {g}, {b})",
        "swatches": [
            {"hex": hex_value, "name": name},
            {"hex": complementary, "name": "互补色"},
        ],
    }


def fetch_pool_list(url: str, label: str) -> list:
    raw = http_get(
        url,
        accept="application/json",
        timeout=30,
        retries=1,
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(payload, list):
        raise ValueError(f"{label} 不是列表")
    return payload


def fetch_pool_list_with_fallback(urls: tuple[str, ...], label: str) -> list:
    last_error: Exception | None = None
    for url in dict.fromkeys(urls):
        try:
            return fetch_pool_list(url, label)
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            last_error = error
            print(f"{label} 备用地址失败（{type(error).__name__}）：{url}", flush=True)
    raise last_error or ValueError(f"{label} 没有可用地址")


def build_light_pool(target: dt.date, previous_light: dict | None = None) -> dict:
    previous_changya: set[str] = set()
    previous_day = target - dt.timedelta(days=1)
    previous_day_path = ARCHIVE_LIGHT_DIR / f"{previous_day.isoformat()}.json"
    previous_day_light = read_json(previous_day_path)
    if not (
        isinstance(previous_day_light, dict)
        and previous_day_light.get("date") == previous_day.isoformat()
    ):
        if (
            isinstance(previous_light, dict)
            and isinstance(previous_light.get("date"), str)
            and previous_light["date"] < target.isoformat()
        ):
            previous_day_light = previous_light
        else:
            previous_day_light = None
    if isinstance(previous_day_light, dict):
        for item in previous_day_light.get("pools", {}).get("changya", []):
            if not isinstance(item, dict):
                continue
            key = str(item.get("link") or item.get("audioUrl") or item.get("title") or "")
            if key:
                previous_changya.add(key)

    pools: dict[str, list] = {
        "duanzi": [],
        "dad-joke": [],
        "answer": [],
        "luck": [],
        "kfc": [],
        "fabing": [],
        "changya": [],
        "color": [],
        "chemical": [],
    }

    static_sources = (
        (
            "duanzi",
            (
                f"{SIXTY_MODULE_BASE}/duanzi/duanzi.json",
                f"{SIXTY_MODULE_MIRROR_BASE}/duanzi/duanzi.json",
            ),
            11,
        ),
        (
            "dad-joke",
            (
                f"{SIXTY_MODULE_BASE}/dad-joke/dad-joke.json",
                f"{SIXTY_MODULE_MIRROR_BASE}/dad-joke/dad-joke.json",
            ),
            23,
        ),
        (
            "answer",
            (
                f"{SIXTY_MODULE_BASE}/answer/answer.json",
                f"{SIXTY_MODULE_MIRROR_BASE}/answer/answer.json",
            ),
            31,
        ),
        (
            "luck",
            (
                f"{SIXTY_MODULE_BASE}/luck/luck.json",
                f"{SIXTY_MODULE_MIRROR_BASE}/luck/luck.json",
            ),
            43,
        ),
        ("kfc", (V50_POOL_URL, V50_POOL_MIRROR_URL), 59),
        (
            "fabing",
            (
                f"{SIXTY_MODULE_BASE}/fabing/fabing.json",
                f"{SIXTY_MODULE_MIRROR_BASE}/fabing/fabing.json",
            ),
            67,
        ),
    )

    for category, urls, salt in static_sources:
        try:
            source = fetch_pool_list_with_fallback(urls, category)
            indices = pick_pool_indices(
                len(source),
                target,
                salt,
                LIGHT_DAILY_POOL_SIZE,
            )
            if category == "duanzi":
                pools[category] = [
                    {"text": clean_text(source[index]), "source": "60s 段子"}
                    for index in indices
                    if clean_text(source[index])
                ]
            elif category == "dad-joke":
                pools[category] = [
                    {
                        "category": "dad-joke",
                        "title": "冷笑话",
                        "body": clean_text(source[index]),
                        "meta": f"Dad Joke · 第 {index + 1} 条",
                    }
                    for index in indices
                    if clean_text(source[index])
                ]
            elif category == "answer":
                for index in indices:
                    row = source[index]
                    if not isinstance(row, dict):
                        continue
                    answer = clean_text(row.get("answer"))
                    if not answer:
                        continue
                    item = {
                        "category": "answer",
                        "title": "答案之书",
                        "body": answer,
                        "meta": f"答案之书 · 第 {index + 1} 条",
                    }
                    answer_en = clean_text(row.get("answer_en"))
                    if answer_en:
                        item["extra"] = answer_en
                    pools[category].append(item)
            elif category == "luck":
                for index in indices:
                    row = source[index]
                    if not isinstance(row, dict):
                        continue
                    contents = [
                        clean_text(item)
                        for item in (row.get("content") if isinstance(row.get("content"), list) else [])
                        if clean_text(item)
                    ]
                    if not contents:
                        continue
                    pools[category].append(
                        {
                            "category": "luck",
                            "title": clean_inline(row.get("good-luck")) or "今日运势",
                            "body": contents[(target.toordinal() + index) % len(contents)],
                        }
                    )
            elif category == "kfc":
                pools[category] = [
                    {
                        "category": "kfc",
                        "title": "疯狂星期四",
                        "body": clean_text(source[index]),
                        "meta": f"v50 文案 · 第 {index + 1} 条",
                    }
                    for index in indices
                    if clean_text(source[index])
                ]
            elif category == "fabing":
                pools[category] = [
                    {
                        "category": "fabing",
                        "title": "发病文学",
                        "body": clean_text(source[index]).replace("[name]", "主人"),
                        "meta": "互联网整活文案",
                    }
                    for index in indices
                    if clean_text(source[index])
                ]
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"{category} 本地池抓取失败（{type(error).__name__}）。", flush=True)

    color_indices = pick_pool_indices(
        len(COLOR_SEEDS),
        target,
        71,
        LIGHT_DAILY_POOL_SIZE,
    )
    pools["color"] = [color_light_item(*COLOR_SEEDS[index]) for index in color_indices]

    try:
        chemistry_source = read_json(CHEMISTRY_POOL_FILE)
        if isinstance(chemistry_source, list):
            chemistry_indices = pick_pool_indices(
                len(chemistry_source),
                target,
                83,
                LIGHT_DAILY_POOL_SIZE,
            )
            for index in chemistry_indices:
                row = chemistry_source[index]
                if not isinstance(row, dict):
                    continue
                cid = row.get("cid")
                name = clean_inline(row.get("name"))
                formula = clean_inline(row.get("formula"))
                if not isinstance(cid, int) or not name:
                    continue
                item = {
                    "category": "chemical",
                    "title": name,
                    "body": f"分子式：{formula}" if formula else "",
                    "link": f"https://pubchem.ncbi.nlm.nih.gov/compound/{cid}",
                    "linkLabel": "在 PubChem 查看",
                    "image": f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{cid}/PNG",
                }
                mass = clean_inline(row.get("mass"))
                if mass:
                    item["meta"] = f"分子量 {mass}"
                name_en = clean_inline(row.get("nameEn"))
                if name_en:
                    item["extra"] = name_en
                pools["chemical"].append(item)
        else:
            raise ValueError("化学池文件不是列表")
    except (OSError, ValueError, TypeError) as error:
        print(f"化学池不可用（{type(error).__name__}）。", flush=True)

    pools["changya"] = fetch_changya_pool(
        target,
        CHANGYA_DAILY_POOL_SIZE,
        previous_changya,
    )

    for category, items in pools.items():
        if items:
            continue
        fallback = light_pool_fallback(target, category, previous_light)
        if fallback:
            pools[category] = fallback
            print(f"{category} 使用历史存档回退（{len(fallback)} 条）。", flush=True)

    return {
        "date": target.isoformat(),
        "generatedAt": now_iso(),
        "pools": pools,
    }


def light_pool_fallback(
    target: dt.date,
    category: str,
    previous_light: dict | None,
) -> list:
    candidates: list[dict] = []
    if (
        isinstance(previous_light, dict)
        and isinstance(previous_light.get("date"), str)
        and previous_light["date"] < target.isoformat()
    ):
        candidates.append(previous_light)

    try:
        paths = sorted(
            ARCHIVE_LIGHT_DIR.glob("*.json"),
            key=lambda path: path.stem,
            reverse=True,
        )
    except OSError:
        paths = []
    for path in paths:
        if path.stem >= target.isoformat():
            continue
        payload = read_json(path)
        if isinstance(payload, dict):
            candidates.append(payload)

    for candidate in candidates:
        pools = candidate.get("pools")
        if not isinstance(pools, dict):
            continue
        items = pools.get(category)
        if isinstance(items, list) and items:
            return items
    return []


FINANCE_FEEDS = {
    "36kr": FeedSpec("36kr", "36氪", "https://www.36kr.com/feed"),
    "sina-finance": FeedSpec(
        "sina-finance",
        "新浪财经",
        "https://rss.sina.com.cn/roll/finance/hot_roll.xml",
    ),
}


def fetch_weibo_board_entries(cate: str) -> list[dict]:
    cookie = WEIBO_BOARD_COOKIE
    raw = http_get(
        f"{WEIBO_BOARD_URL}{cate}",
        accept="text/html",
        timeout=25,
        retries=1,
        headers={
            "User-Agent": BROWSER_USER_AGENT,
            "Referer": "https://s.weibo.com/",
            "Cookie": cookie,
        },
    )
    text = raw.decode("utf-8", errors="ignore")
    entries: list[dict] = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", text, re.S):
        rank_match = re.search(r'<td class="td-01[^"]*">\s*(.*?)\s*</td>', row, re.S)
        if not rank_match or not re.fullmatch(r"\d+", clean_inline(rank_match.group(1))):
            continue
        link_match = re.search(
            r'<td class="td-02">.*?<a href="([^"]+)"[^>]*>(.*?)</a>',
            row,
            re.S,
        )
        if not link_match:
            continue
        title = clean_inline(link_match.group(2))
        href = html.unescape(link_match.group(1)).strip()
        if not title:
            continue
        url = f"https://s.weibo.com{href}" if href.startswith("/") else href
        heat_match = re.search(r'<td class="td-02">.*?<span>\s*([\d,]+)\s*</span>', row, re.S)
        hot_value = None
        if heat_match:
            try:
                hot_value = int(heat_match.group(1).replace(",", ""))
            except ValueError:
                hot_value = None
        entries.append(
            {
                "title": truncate(title, 140),
                "url": url,
                "hotValue": hot_value,
            }
        )
        if len(entries) >= 10:
            break
    return entries


def fetch_weibo_entertainment() -> list[dict]:
    return fetch_weibo_board_entries("entrank")


def fetch_weibo_headlines() -> list[dict]:
    items: list[dict] = []
    for entry in fetch_weibo_board_entries("socialevent"):
        meta = (
            f"热度 {entry['hotValue']}"
            if isinstance(entry.get("hotValue"), int)
            else ""
        )
        normalized = channel_entry(entry.get("title"), entry.get("url"), meta)
        if normalized:
            items.append(normalized)
    return items


def fetch_douyin_entertainment() -> list[dict]:
    raw = http_get(
        DOUYIN_ENTERTAINMENT_URL,
        accept="application/json",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    rows = payload.get("data", {}).get("word_list", [])
    if not isinstance(rows, list):
        return []
    items: list[dict] = []
    for row in rows[:10]:
        if not isinstance(row, dict):
            continue
        title = clean_inline(row.get("word"))
        if not title:
            continue
        link = f"https://www.douyin.com/search/{urllib.parse.quote(title)}"
        hot_value = row.get("hot_value")
        meta = f"热度 {hot_value}" if hot_value is not None else ""
        entry = channel_entry(title, link, meta)
        if entry:
            items.append(entry)
    return items


def fetch_bilibili_entertainment() -> list[dict]:
    raw = http_get(
        BILIBILI_ENTERTAINMENT_URL,
        accept="application/json",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    rows = payload.get("data", {}).get("list", [])
    if not isinstance(rows, list):
        return []
    items: list[dict] = []
    for row in rows[:10]:
        if not isinstance(row, dict):
            continue
        title = clean_inline(row.get("title"))
        bvid = clean_inline(row.get("bvid"))
        if not title or not bvid:
            continue
        owner = row.get("owner") if isinstance(row.get("owner"), dict) else {}
        stat = row.get("stat") if isinstance(row.get("stat"), dict) else {}
        views = stat.get("view")
        meta = f"播放 {views}" if isinstance(views, (int, float)) else ""
        entry = channel_entry(
            title,
            f"https://www.bilibili.com/video/{bvid}",
            meta,
            owner.get("name"),
        )
        if entry:
            items.append(entry)
    return items


def fetch_maoyan_global() -> list[dict]:
    raw = http_get(
        MAOYAN_GLOBAL_URL,
        accept="text/html",
        timeout=25,
        retries=1,
        headers={
            "User-Agent": BROWSER_USER_AGENT,
            "Referer": "https://piaofang.maoyan.com/",
        },
    )
    text = raw.decode("utf-8", errors="ignore").replace("undefined", "null")
    match = re.search(r"var props = (\{.*?\});", text, re.S)
    if not match:
        return []
    payload = json.loads(match.group(1))
    rows = payload.get("data", {}).get("detail", {}).get("list", [])
    if not isinstance(rows, list):
        return []
    items: list[dict] = []
    for row in rows[:10]:
        if not isinstance(row, dict):
            continue
        title = clean_inline(row.get("movieName"))
        if not title:
            continue
        raw_value = row.get("rawValue")
        box_desc = ""
        if isinstance(raw_value, (int, float)):
            if raw_value >= 100_000_000:
                box_desc = f"{raw_value / 100_000_000:.2f}亿"
            elif raw_value >= 10_000:
                box_desc = f"{raw_value / 10_000:.2f}万"
            else:
                box_desc = f"{raw_value:g}"
        release = clean_inline(row.get("releaseTime"))
        movie_id = row.get("movieId")
        url = f"https://piaofang.maoyan.com/movie/{movie_id}" if movie_id else None
        entry = channel_entry(
            title,
            url,
            f"全球票房 {box_desc}" if box_desc else "",
            f"{release} 年" if release else "",
        )
        if entry:
            items.append(entry)
    return items


def fetch_github_trending() -> list[dict]:
    raw = http_get(
        GITHUB_TRENDING_URL,
        accept="text/html",
        timeout=25,
        retries=1,
        headers={
            "User-Agent": BROWSER_USER_AGENT,
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    text = raw.decode("utf-8", errors="ignore")
    items: list[dict] = []
    for article in re.findall(r'<article class="Box-row">(.*?)</article>', text, re.S)[:10]:
        link_match = re.search(r'<h2[^>]*>.*?<a[^>]*href="([^"]+)"', article, re.S)
        if not link_match:
            continue
        href = link_match.group(1).strip("/")
        parts = href.split("/")
        if len(parts) != 2:
            continue
        description = re.search(
            r'<p class="col-9 color-fg-muted my-1[^"]*">(.*?)</p>',
            article,
            re.S,
        )
        stars_today = re.search(r"([\d,]+)\s*stars today", article)
        language = re.search(
            r'<span itemprop="programmingLanguage">(.*?)</span>', article, re.S
        )
        meta_parts = []
        if stars_today:
            meta_parts.append(f"★ {stars_today.group(1)} today")
        if language:
            meta_parts.append(clean_inline(language.group(1)))
        entry = channel_entry(
            href,
            f"https://github.com/{href}",
            " · ".join(part for part in meta_parts if part),
            clean_text(description.group(1)) if description else "",
        )
        if entry:
            items.append(entry)
    return items


def fetch_hupu_hot() -> list[dict]:
    raw = http_get(
        HUPU_HOT_URL,
        accept="text/html",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    text = raw.decode("utf-8", errors="ignore")
    items: list[dict] = []
    blocks = re.findall(
        r'<div class="t-info">\s*<a href="([^"]+)"[^>]*class="[^"]*"[^>]*>\s*<span class="t-title">(.*?)</span>\s*</a>\s*<span class="t-lights">(.*?)</span>\s*<span class="t-replies">(.*?)</span>',
        text,
        re.S,
    )
    for href, title, lights, replies in blocks[:10]:
        url = href if href.startswith("http") else f"https://bbs.hupu.com{href}"
        meta = f"{clean_inline(lights)} · {clean_inline(replies)}"
        entry = channel_entry(title, url, meta)
        if entry:
            items.append(entry)
    return items


def stock_entry(
    name: object,
    url: str,
    price: float,
    change: float,
    change_pct: float,
    market: str,
) -> dict | None:
    entry = channel_entry(name, url)
    if not entry:
        return None
    entry.update(
        {
            "price": round(price, 2),
            "change": round(change, 2),
            "changePct": round(change_pct, 2),
            "market": market,
        }
    )
    return entry


def fetch_stock_indices() -> list[dict]:
    raw = http_get(
        STOCK_QUOTES_URL,
        accept="application/json",
        timeout=20,
        retries=1,
        headers={
            "User-Agent": BROWSER_USER_AGENT,
            "Referer": "https://quote.eastmoney.com/",
        },
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    rows = payload.get("data", {}).get("diff", [])
    if not isinstance(rows, list):
        return []

    items: list[dict] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        code = clean_inline(row.get("f12"))
        name = clean_inline(row.get("f14"))
        if not code or not name:
            continue
        try:
            price = float(row.get("f2"))
            change_pct = float(row.get("f3"))
            change = float(row.get("f4"))
        except (TypeError, ValueError):
            continue
        name = STOCK_NAME_OVERRIDES.get(code, name)

        if code in STOCK_GLOBAL_META:
            market, yahoo_symbol = STOCK_GLOBAL_META[code]
            url = (
                "https://finance.yahoo.com/quote/"
                f"{urllib.parse.quote(yahoo_symbol, safe='')}/"
            )
        else:
            market = "A股"
            url = f"https://quote.eastmoney.com/zs{code}.html"

        entry = stock_entry(name, url, price, change, change_pct, market)
        if entry:
            items.append(entry)
    return items


def fetch_sina_finance() -> list[dict]:
    raw = http_get(
        "https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2516&num=20&page=1",
        accept="application/json",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    rows = payload.get("result", {}).get("data", [])
    if not isinstance(rows, list):
        return []
    items: list[dict] = []
    for row in rows[:10]:
        if not isinstance(row, dict):
            continue
        title = clean_inline(row.get("title"))
        url = parse_url(row.get("url"))
        if not title or not url:
            continue
        ctime = row.get("ctime")
        meta = ""
        if isinstance(ctime, (int, float)) or (
            isinstance(ctime, str) and ctime.isdigit()
        ):
            meta = dt.datetime.fromtimestamp(
                int(ctime), tz=dt.timezone.utc
            ).astimezone(TZ).strftime("%m-%d %H:%M")
        entry = channel_entry(title, url, meta or "新浪财经")
        if entry:
            items.append(entry)
    return items


def fetch_finance_channel(key: str, target: dt.date) -> list[dict]:
    if key == "sina-finance":
        return fetch_sina_finance()
    spec = FINANCE_FEEDS.get(key)
    if spec is None:
        return []
    items: list[dict] = []
    for story in fetch_rss_stories(spec, target)[:10]:
        entry = channel_entry(
            story.get("title"),
            story.get("url"),
            story.get("timeLabel") or spec.label,
            story.get("summary"),
        )
        if entry:
            items.append(entry)
    return items


CHANNEL_SPECS = (
    ("zhihu", "知乎", (("hot", "热榜", "zhihu"),)),
    (
        "douyin",
        "抖音",
        (
            ("hot", "热榜", "douyin"),
            ("ent", "娱乐", "douyin:ent"),
        ),
    ),
    (
        "bili",
        "B站",
        (
            ("hot", "热榜", "bili"),
            ("ent", "娱乐", "bili:ent"),
        ),
    ),
    ("rednote", "小红书", (("hot", "热榜", "rednote"),)),
    ("dongchedi", "懂车帝", (("hot", "热榜", "dongchedi"),)),
    ("tieba", "百度贴吧", (("hot", "热榜", "baidu/tieba"),)),
    ("toutiao", "今日头条", (("hot", "热榜", "toutiao"),)),
    ("baidu-hot", "百度热搜", (("hot", "热搜", "baidu/hot"),)),
    (
        "douban",
        "豆瓣",
        (
            ("movie", "电影", "douban/weekly/movie"),
            ("tv_chinese", "国产剧", "douban/weekly/tv_chinese"),
            ("tv_global", "全球剧", "douban/weekly/tv_global"),
            ("show_chinese", "国内综艺", "douban/weekly/show_chinese"),
            ("show_global", "全球综艺", "douban/weekly/show_global"),
        ),
    ),
    (
        "maoyan",
        "猫眼",
        (
            ("movie", "实时票房", "maoyan/realtime/movie"),
            ("tv", "电视收视", "maoyan/realtime/tv"),
            ("web", "网播热度", "maoyan/realtime/web"),
            ("global", "全球票房", "maoyan:global"),
        ),
    ),
    (
        "ncm",
        "网易云音乐",
        (
            ("hot", "热歌榜", "ncm-rank/3778678"),
            ("soar", "飙升榜", "ncm-rank/19723756"),
            ("new", "新歌榜", "ncm-rank/3779629"),
            ("original", "原创榜", "ncm-rank/2884035"),
            ("acg", "ACG榜", "ncm-rank/71385702"),
            ("western", "欧美热歌榜", "ncm-rank/2809513713"),
        ),
    ),
    (
        "it-news",
        "IT之家",
        (
            ("latest", "最新", "it-news"),
            ("day", "日榜", "it-news/rank?type=day"),
            ("week", "周榜", "it-news/rank?type=week"),
            ("month", "月榜", "it-news/rank?type=month"),
        ),
    ),
    ("ai-news", "AI资讯", (("latest", "快报", "ai-news?date={date}"),)),
    (
        "hacker-news",
        "Hacker News",
        (
            ("top", "Top", "hn:top"),
            ("new", "New", "hn:new"),
            ("best", "Best", "hn:best"),
        ),
    ),
    ("hupu", "虎扑", (("hot", "步行街热帖", "hupu:hot"),)),
    ("github", "GitHub", (("trending", "Trending", "github:trending"),)),
    ("36kr", "36氪", (("latest", "最新", "rss:36kr"),)),
    ("sina-finance", "新浪财经", (("latest", "要闻", "rss:sina-finance"),)),
    ("stock", "股票", (("indices", "主要指数", "stock:indices"),)),
)


def fetch_sixty_v3(
    path: str,
    *,
    bases: tuple[str, ...] = V3_API_BASES,
    timeout: int = 25,
) -> object:
    clean_path = path.strip().lstrip("/")
    last_error: Exception | None = None

    for base in bases:
        url = f"{base}/v3/{clean_path}"
        try:
            raw = http_get(
                url,
                accept="application/json",
                timeout=timeout,
                retries=0,
                headers={"Cache-Control": "no-cache"},
            )
            payload = json.loads(raw.decode("utf-8-sig"))
            if isinstance(payload, dict):
                error = payload.get("error")
                if isinstance(error, dict):
                    raise ValueError(str(error.get("message") or error.get("code")))
                if payload.get("code") in {400, 401, 403, 404, 429, 500, 502, 503}:
                    raise ValueError(str(payload.get("message") or payload.get("code")))
            return payload
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            last_error = error

    raise RuntimeError(f"接口请求失败：{last_error}")


def fetch_sixty_data(
    path: str,
    *,
    bases: tuple[str, ...] = CHANNEL_API_BASES,
    timeout: int = 25,
) -> object:
    clean_path = path.strip().lstrip("/")
    last_error: Exception | None = None

    for base in bases:
        url = f"{base}/v2/{clean_path}"
        url = f"{url}{'&' if '?' in url else '?'}encoding=json"
        try:
            raw = http_get(
                url,
                accept="application/json",
                timeout=timeout,
                retries=0,
                headers={"Cache-Control": "no-cache"},
            )
            payload = json.loads(raw.decode("utf-8-sig"))
            if not isinstance(payload, dict):
                raise ValueError("接口返回格式不正确")
            if payload.get("code") != 200:
                raise ValueError(str(payload.get("message") or payload.get("code")))
            return payload.get("data")
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            last_error = error

    raise RuntimeError(f"接口请求失败：{last_error}")


def channel_entry(
    title: object,
    url: object = None,
    meta: object = None,
    subtitle: object = None,
) -> dict | None:
    clean_title = clean_inline(title)
    if not clean_title:
        return None
    entry: dict[str, str] = {"title": truncate(clean_title, 140)}
    parsed_url = parse_url(html.unescape(url)) if isinstance(url, str) else parse_url(url)
    if parsed_url:
        entry["url"] = parsed_url
    clean_meta = clean_text(meta)
    if clean_meta:
        entry["meta"] = truncate(clean_meta, 80)
    clean_subtitle = clean_text(subtitle)
    if clean_subtitle:
        entry["subtitle"] = truncate(clean_subtitle, 220)
    return entry


def fetch_hn_view(view: str) -> list:
    raw = http_get(
        f"https://hacker-news.firebaseio.com/v0/{view}stories.json",
        accept="application/json",
        timeout=25,
        retries=1,
    )
    ids = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(ids, list):
        raise ValueError("Hacker News 列表格式不正确")

    story_ids = [int(item) for item in ids[:10] if isinstance(item, (int, str)) and str(item).isdigit()]

    def fetch_story(story_id: int) -> dict | None:
        try:
            detail_raw = http_get(
                f"https://hacker-news.firebaseio.com/v0/item/{story_id}.json",
                accept="application/json",
                timeout=20,
                retries=1,
            )
            detail = json.loads(detail_raw.decode("utf-8-sig"))
            if isinstance(detail, dict) and detail.get("title"):
                return detail
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError):
            return None
        return None

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        details = list(pool.map(fetch_story, story_ids))

    rows = []
    for detail in details:
        if not isinstance(detail, dict):
            continue
        created_at = detail.get("time")
        created = (
            dt.datetime.fromtimestamp(created_at, tz=dt.timezone.utc).astimezone(TZ).strftime("%Y-%m-%d %H:%M")
            if isinstance(created_at, (int, float))
            else ""
        )
        rows.append(
            {
                "title": clean_inline(detail.get("title")),
                "link": parse_url(detail.get("url"))
                or f"https://news.ycombinator.com/item?id={detail.get('id')}",
                "score": detail.get("score") or 0,
                "author": clean_inline(detail.get("by")),
                "created": created,
            }
        )
    return rows


def normalize_channel_items(channel: str, view: str, data: object) -> list[dict]:
    if channel == "maoyan":
        if not isinstance(data, dict):
            return []
        rows = data.get("list")
        if not isinstance(rows, list):
            return []
        entries: list[dict] = []
        for row in rows[:10]:
            if not isinstance(row, dict):
                continue
            if view == "movie":
                entry = channel_entry(
                    row.get("movie_name"),
                    meta=row.get("box_office_desc"),
                    subtitle=row.get("release_info"),
                )
            elif view == "tv":
                market_rate = row.get("market_rate")
                entry = channel_entry(
                    row.get("programme_name"),
                    meta=f"收视率 {market_rate}%" if isinstance(market_rate, (int, float)) else "",
                    subtitle=row.get("channel_name"),
                )
            else:
                entry = channel_entry(
                    row.get("series_name"),
                    meta=row.get("curr_heat_desc"),
                    subtitle=row.get("release_info"),
                )
            if entry:
                entries.append(entry)
        return entries

    if channel == "ai-news":
        rows = data.get("news") if isinstance(data, dict) else None
        if not isinstance(rows, list):
            return []
        entries = []
        for row in rows[:10]:
            if not isinstance(row, dict):
                continue
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=row.get("source"),
                subtitle=row.get("detail"),
            )
            if entry:
                entries.append(entry)
        return entries

    if not isinstance(data, list):
        return []

    entries = []
    for row in data[:10]:
        if not isinstance(row, dict):
            continue
        entry = None
        if channel == "toutiao":
            hot_value = row.get("hot_value")
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=f"热度 {hot_value}" if hot_value is not None else "",
            )
        elif channel == "baidu-hot":
            score = clean_inline(row.get("score_desc"))
            entry = channel_entry(
                row.get("title"),
                row.get("url"),
                meta=f"热度 {score}" if score else "",
                subtitle=row.get("desc"),
            )
        elif channel == "zhihu":
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=row.get("hot_value_desc"),
                subtitle=row.get("detail"),
            )
        elif channel == "douyin":
            hot_value = row.get("hot_value")
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=f"热度 {hot_value}" if hot_value is not None else "",
                subtitle=row.get("title"),
            )
        elif channel == "bili":
            entry = channel_entry(row.get("title"), row.get("link"), meta="B站热搜")
        elif channel == "rednote":
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=row.get("score"),
            )
        elif channel == "dongchedi":
            entry = channel_entry(
                row.get("title"),
                row.get("url"),
                meta=row.get("score_desc"),
            )
        elif channel == "tieba":
            entry = channel_entry(
                row.get("title"),
                row.get("url"),
                meta=f"讨论 {row.get('score_desc')}" if row.get("score_desc") else "",
                subtitle=row.get("desc"),
            )
        elif channel == "douban":
            rating = row.get("rating")
            entry = channel_entry(
                row.get("title"),
                row.get("url"),
                meta=f"评分 {rating}" if rating else "",
                subtitle=row.get("card_subtitle"),
            )
        elif channel == "ncm":
            artists = row.get("artist")
            artist_names = (
                " / ".join(
                    clean_inline(item.get("name"))
                    for item in artists
                    if isinstance(item, dict) and clean_inline(item.get("name"))
                )
                if isinstance(artists, list)
                else ""
            )
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=artist_names,
            )
        elif channel == "it-news":
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=row.get("created"),
                subtitle=row.get("description"),
            )
        elif channel == "hacker-news":
            entry = channel_entry(
                row.get("title"),
                row.get("link"),
                meta=f"{row.get('score', 0)} points · {row.get('author', '')}",
            )
        if entry:
            entries.append(entry)
    return entries


def fetch_channels(target: dt.date) -> tuple[dict, str]:
    jobs: list[tuple[str, str, str, str, str]] = []
    for channel, label, view_specs in CHANNEL_SPECS:
        for view_key, view_label, raw_path in view_specs:
            jobs.append((channel, label, view_key, view_label, raw_path))

    def fetch_job(
        job: tuple[str, str, str, str, str],
    ) -> tuple[str, str, str, list[dict], str]:
        channel, label, view_key, view_label, raw_path = job
        path = raw_path.replace("{date}", target.isoformat())
        try:
            if path.startswith("hn:"):
                data = fetch_hn_view(path[3:])
                items = normalize_channel_items(channel, view_key, data)
            elif path == "douyin:ent":
                items = fetch_douyin_entertainment()
            elif path == "bili:ent":
                items = fetch_bilibili_entertainment()
            elif path == "maoyan:global":
                items = fetch_maoyan_global()
            elif path == "hupu:hot":
                items = fetch_hupu_hot()
            elif path == "github:trending":
                items = fetch_github_trending()
            elif path == "stock:indices":
                items = fetch_stock_indices()
            elif path.startswith("rss:"):
                items = fetch_finance_channel(path[4:], target)
            else:
                data = fetch_sixty_data(path, timeout=12)
                items = normalize_channel_items(channel, view_key, data)
            if not items:
                return channel, view_key, view_label, [], f"{label} / {view_label} 暂时没有内容。"
            return channel, view_key, view_label, items, ""
        except Exception as error:  # noqa: BLE001 - one source must not kill the issue
            message = f"{label} / {view_label} 抓取失败（{type(error).__name__}）。"
            return channel, view_key, view_label, [], message

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(fetch_job, jobs))

    views_by_channel: dict[str, list[dict]] = {}
    labels_by_channel: dict[str, str] = {}
    for channel, label, _view_key, _view_label, _path in jobs:
        labels_by_channel[channel] = label

    for channel, view_key, view_label, items, message in results:
        if message:
            print(message, flush=True)
        if items:
            views_by_channel.setdefault(channel, []).append(
                {"key": view_key, "label": view_label, "items": items}
            )

    channels: dict[str, dict] = {}
    for channel, label, _views in CHANNEL_SPECS:
        views = views_by_channel.get(channel)
        if views:
            channels[channel] = {"label": labels_by_channel.get(channel, label), "views": views}

    if len(channels) == len(CHANNEL_SPECS):
        status = "ok"
    elif channels:
        status = "partial"
    else:
        status = "error"
    return channels, status


GOLD_HTML_URL = "http://www.huangjinjiage.cn/jinrijinjia.html"
GOLD_HOME_URL = "http://www.huangjinjiage.cn/"


def clean_html_cell(value: str) -> str:
    return clean_text(html.unescape(re.sub(r"<[^>]+>", " ", value)))


def gold_html_table(html_text: str, heading: str) -> list[list[str]]:
    match = re.search(
        rf"<h2[^>]*>[^<]*{re.escape(heading)}[^<]*</h2>.*?<table[^>]*>(.*?)</table>",
        html_text,
        re.S,
    )
    if not match:
        return []
    rows: list[list[str]] = []
    for row_html in re.findall(r"<tr[^>]*>(.*?)</tr>", match.group(1), re.S):
        cells = [
            clean_html_cell(cell)
            for cell in re.findall(r"<td[^>]*>(.*?)</td>", row_html, re.S)
        ]
        if cells:
            rows.append(cells)
    return rows


def gold_html_quotes(html_text: str) -> dict[str, dict]:
    quotes: dict[str, dict] = {}
    for row_html in re.findall(r'<tr[^>]*id="jiage\d+"[^>]*>(.*?)</tr>', html_text, re.S):
        cells = [
            clean_html_cell(cell)
            for cell in re.findall(r"<td[^>]*>(.*?)</td>", row_html, re.S)
        ]
        if len(cells) >= 4 and cells[0]:
            quotes[cells[0]] = {
                "latest": cells[1],
                "change": cells[2],
                "changePct": cells[3],
                "date": cells[-1],
            }
    return quotes


def to_float(value: object) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    text = clean_inline(value).replace(",", "").replace("%", "").strip()
    if not text or text in {"-", "—", "N/A", "--"}:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def apply_gold_changes(
    gold: dict,
    quotes: dict[str, dict] | None,
    usd_cny: float | None,
) -> None:
    if not quotes:
        return

    international = quotes.get("国际金价", {})
    domestic = quotes.get("国内金价", {})
    inter_change = to_float(international.get("change"))
    inter_pct = to_float(international.get("changePct"))
    domestic_change = to_float(domestic.get("change"))
    domestic_pct = to_float(domestic.get("changePct"))

    for metal in gold.get("metals", []):
        name = metal.get("name", "")
        change: float | None = None
        change_pct: float | None = None
        if name in {"今日金价", "黄金价格"} and inter_change is not None and usd_cny:
            change = inter_change * usd_cny / 31.1035
            change_pct = inter_pct
        elif name in {"黄金_9999", "黄金_T+D"} and domestic_change is not None:
            change = domestic_change
            change_pct = domestic_pct
        elif name in {"伦敦金(现货黄金)", "纽约黄金(美国)"} and inter_change is not None:
            change = inter_change
            change_pct = inter_pct

        if change is not None:
            metal["change"] = round(change, 2)
        if change_pct is not None:
            metal["changePct"] = round(change_pct, 2)


def fetch_gold_tables() -> dict:
    raw = http_get(
        GOLD_HTML_URL,
        accept="text/html,application/xhtml+xml",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    html_text = raw.decode("utf-8", errors="replace")
    home_raw = http_get(
        GOLD_HOME_URL,
        accept="text/html,application/xhtml+xml",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    home_html = home_raw.decode("utf-8", errors="replace")

    stores: list[dict] = []
    for cells in gold_html_table(html_text, "各大金店今日金价"):
        if len(cells) < 3:
            continue
        pairs = [(cells[1], cells[2])]
        if len(cells) >= 5:
            pairs.append((cells[3], cells[4]))
        for product, price in pairs:
            if "黄金" not in product or price in {"", "-"}:
                continue
            stores.append(
                {
                    "brand": cells[0],
                    "product": product.replace("价格", ""),
                    "price": price.replace("元/克", "").strip(),
                    "unit": "元/克",
                }
            )

    banks: list[dict] = []
    for cells in gold_html_table(html_text, "银行金条今日金价"):
        if len(cells) < 3 or cells[2] in {"", "-"}:
            continue
        banks.append(
            {
                "bank": cells[0],
                "product": cells[1].replace("价格", ""),
                "price": cells[2].replace("元/克", "").strip(),
                "unit": "元/克",
            }
        )

    recycle: list[dict] = []
    for cells in gold_html_table(html_text, "黄金回收今日金价"):
        if len(cells) < 3 or cells[1] in {"", "-"}:
            continue
        recycle.append(
            {
                "type": cells[0].replace("价格", ""),
                "price": cells[1].replace("元/克", "").strip(),
                "purity": cells[2],
                "unit": "元/克",
            }
        )

    return {
        "stores": stores,
        "banks": banks,
        "recycle": recycle,
        "quotes": gold_html_quotes(home_html),
    }


def normalize_gold(data: object) -> dict | None:
    if not isinstance(data, dict):
        return None

    def rows(key: str) -> list:
        value = data.get(key)
        return value if isinstance(value, list) else []

    metals = [
        {
            "name": clean_inline(row.get("name")),
            "sellPrice": clean_inline(row.get("sellPrice") or row.get("sell_price")),
            "todayPrice": clean_inline(row.get("todayPrice") or row.get("today_price")),
            "highPrice": clean_inline(row.get("highPrice") or row.get("high_price")),
            "lowPrice": clean_inline(row.get("lowPrice") or row.get("low_price")),
            "unit": clean_inline(row.get("unit")),
            "updated": clean_inline(row.get("updated")),
        }
        for row in rows("metals")
        if isinstance(row, dict) and clean_inline(row.get("name"))
    ]
    stores = [
        {
            "brand": clean_inline(row.get("brand")),
            "product": clean_inline(row.get("product")),
            "price": clean_inline(row.get("price")),
            "unit": clean_inline(row.get("unit")),
        }
        for row in rows("stores")
        if isinstance(row, dict) and clean_inline(row.get("brand"))
    ]
    banks = [
        {
            "bank": clean_inline(row.get("bank")),
            "product": clean_inline(row.get("product")),
            "price": clean_inline(row.get("price")),
            "unit": clean_inline(row.get("unit")),
        }
        for row in rows("banks")
        if isinstance(row, dict) and clean_inline(row.get("bank"))
    ]
    recycle = [
        {
            "type": clean_inline(row.get("type")),
            "price": clean_inline(row.get("price")),
            "purity": clean_inline(row.get("purity")),
            "unit": clean_inline(row.get("unit")),
        }
        for row in rows("recycle")
        if isinstance(row, dict) and clean_inline(row.get("type"))
    ]

    if not metals and not stores and not banks and not recycle:
        return None

    return {
        "date": clean_inline(data.get("date")),
        "metals": metals,
        "stores": stores,
        "banks": banks,
        "recycle": recycle,
    }


def silver_from_quotes(quotes: dict[str, dict] | None) -> dict | None:
    if not quotes:
        return None
    specs = (
        ("国内银价", "国内银价", "元/克"),
        ("国际银价", "国际银价", "美元/盎司"),
    )
    items = []
    date = None
    for key, label, unit in specs:
        quote = quotes.get(key)
        if not quote:
            continue
        item = {
            "name": label,
            "price": clean_inline(quote.get("latest")),
            "unit": unit,
        }
        change = to_float(quote.get("change"))
        change_pct = to_float(quote.get("changePct"))
        if change is not None:
            item["change"] = round(change, 2)
        if change_pct is not None:
            item["changePct"] = round(change_pct, 2)
        items.append(item)
        date = date or clean_inline(quote.get("date"))
    if not items:
        return None
    return {"date": date, "items": items}


def fetch_copper() -> tuple[dict | None, str]:
    items: list[dict] = []
    ccmn_date = None
    ccmn_updated = None

    try:
        raw = http_get(
            CCMN_COPPER_URL,
            accept="application/json",
            timeout=20,
            retries=1,
            headers={
                "Referer": "https://m.ccmn.cn/mhangqing/mcjxh/",
                "X-Requested-With": "XMLHttpRequest",
                "User-Agent": BROWSER_USER_AGENT,
            },
        )
        payload = json.loads(raw.decode("utf-8-sig"))
        if not isinstance(payload, dict) or not payload.get("success"):
            raise ValueError("长江有色返回格式不正确")
        rows = payload.get("body", {}).get("priceList", [])
        if not isinstance(rows, list):
            raise ValueError("长江有色价格列表格式不正确")
        row = next(
            (
                item
                for item in rows
                if isinstance(item, dict)
                and clean_inline(item.get("productSortName")) == "1#铜"
            ),
            None,
        )
        if row is None:
            raise ValueError("长江有色没有 1#铜")
        price = to_float(row.get("avgPrice"))
        change = to_float(row.get("highsLowsAmount"))
        if price is None:
            raise ValueError("长江有色铜价为空")
        item = {
            "name": "长江现货 1#铜",
            "price": f"{price:.0f}",
            "unit": clean_inline(row.get("unit")) or "元/吨",
        }
        if change is not None:
            item["change"] = round(change, 2)
            previous = price - change
            if previous:
                item["changePct"] = round(change / previous * 100, 2)
        items.append(item)
        ccmn_date = clean_inline(row.get("publishDate"))
        ccmn_updated = clean_inline(row.get("publishTime"))
    except (
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
    ) as error:
        print(f"长江有色铜价接口不可用（{type(error).__name__}）。", flush=True)

    try:
        raw = http_get(
            YAHOO_COPPER_URL,
            accept="application/json",
            timeout=20,
            retries=1,
            headers={"User-Agent": BROWSER_USER_AGENT},
        )
        payload = json.loads(raw.decode("utf-8-sig"))
        meta = payload["chart"]["result"][0]["meta"]
        price = to_float(meta.get("regularMarketPrice"))
        previous = to_float(meta.get("chartPreviousClose") or meta.get("previousClose"))
        if price is None or previous is None or previous == 0:
            raise ValueError("Yahoo 铜价为空")
        change = price - previous
        market_time = meta.get("regularMarketTime")
        date = None
        if isinstance(market_time, (int, float)):
            date = dt.datetime.fromtimestamp(
                market_time, tz=dt.timezone.utc
            ).astimezone(TZ).date().isoformat()
        items.append(
            {
                "name": "COMEX 铜",
                "price": f"{price:.3f}",
                "unit": "美元/磅",
                "change": round(change, 3),
                "changePct": round(change / previous * 100, 2),
            }
        )
        ccmn_date = ccmn_date or date
    except (
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
        KeyError,
        IndexError,
        TypeError,
    ) as error:
        print(f"COMEX 铜价接口不可用（{type(error).__name__}）。", flush=True)

    if not items:
        return None, "error"
    return {
        "date": ccmn_date,
        "updated": ccmn_updated,
        "items": items,
    }, "ok"


GOLD_PRICE_BOUNDS = {
    "今日金价": (300.0, 2000.0),
    "黄金价格": (300.0, 2000.0),
    "黄金_9999": (300.0, 2000.0),
    "黄金_T+D": (300.0, 2000.0),
    "伦敦金(现货黄金)": (800.0, 5000.0),
    "纽约黄金(美国)": (800.0, 5000.0),
    "白银价格": (3.0, 100.0),
    "铂金价格": (50.0, 2000.0),
    "钯金价格": (50.0, 2000.0),
}


def validate_gold(gold: dict | None) -> bool:
    if not isinstance(gold, dict):
        return False
    metals = {
        clean_inline(row.get("name")): row
        for row in gold.get("metals", [])
        if isinstance(row, dict)
    }
    for name, (lower, upper) in GOLD_PRICE_BOUNDS.items():
        row = metals.get(name)
        if row is None:
            return False
        sell = to_float(row.get("sellPrice"))
        if sell is None or not lower <= sell <= upper:
            return False
        high = to_float(row.get("highPrice"))
        low = to_float(row.get("lowPrice"))
        if high is not None and not lower <= high <= upper:
            return False
        if low is not None and not lower <= low <= upper:
            return False
        if high is not None and low is not None and low > high:
            return False
    return True


def fetch_gold(
    exchange: dict | None = None,
    previous: dict | None = None,
) -> tuple[dict | None, dict | None, str]:
    try:
        gold: dict | None = None
        for attempt in range(3):
            try:
                try:
                    data = fetch_sixty_v3("gold-price", timeout=20)
                except (
                    RuntimeError,
                    urllib.error.HTTPError,
                    urllib.error.URLError,
                    TimeoutError,
                    OSError,
                    ValueError,
                ) as v3_error:
                    print(f"金价 v3 接口不可用（{type(v3_error).__name__}），尝试 v2。", flush=True)
                    data = fetch_sixty_data("gold-price")
                candidate = normalize_gold(data)
                if candidate is not None and validate_gold(candidate):
                    gold = candidate
                    break
                print("金价数据校验未通过，稍后重试。", flush=True)
            except (
                urllib.error.HTTPError,
                urllib.error.URLError,
                TimeoutError,
                OSError,
                ValueError,
                RuntimeError,
            ) as error:
                print(f"金价接口尝试失败（{type(error).__name__}）。", flush=True)
            if attempt < 2:
                time.sleep(2)

        status = "ok"
        if gold is None:
            previous_gold = previous.get("gold") if isinstance(previous, dict) else None
            if validate_gold(previous_gold):
                gold = previous_gold
                status = "fallback"
                print("今天金价数据不可用，暂用上一期完整金价。", flush=True)
            else:
                raise ValueError("金价数据校验失败")

        usd_cny = None
        if exchange:
            usd = next(
                (
                    item
                    for item in exchange.get("items", [])
                    if item.get("currency") == "USD"
                ),
                None,
            )
            if usd and isinstance(usd.get("rate"), (int, float)):
                usd_cny = float(usd["rate"])
        silver = None
        try:
            tables = fetch_gold_tables()
            for key in ("stores", "banks", "recycle"):
                if not gold[key]:
                    gold[key] = tables.get(key, [])
            apply_gold_changes(gold, tables.get("quotes"), usd_cny)
            silver = silver_from_quotes(tables.get("quotes"))
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as table_error:
            print(f"金店表格补抓失败（{type(table_error).__name__}）。", flush=True)
        return gold, silver, status
    except (
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
        RuntimeError,
    ) as error:
        print(f"金价接口不可用（{type(error).__name__}）。", flush=True)
        return None, None, "error"


OIL_HISTORY_HEADERS = (
    "89汽油",
    "92汽油",
    "95汽油",
    "98汽油",
    "0柴油",
    "-10柴油",
    "-20柴油",
    "-35柴油",
)


def parse_oil_history(html_text: str) -> list[tuple[dt.date, list[float]]]:
    rows: list[tuple[dt.date, list[float]]] = []
    pattern = re.compile(
        r'<div class="w-\[140px\][^"]*">(\d{4}-\d{2}-\d{2})</div>(.*?)(?=<div class="w-\[140px\]|$)',
        re.S,
    )
    for date_text, body in pattern.findall(html_text):
        prices = re.findall(
            r'<span class="w-10[^"]*tabular-nums[^"]*">([\d.]+)</span>',
            body,
        )
        if len(prices) < len(OIL_HISTORY_HEADERS):
            continue
        try:
            day = dt.date.fromisoformat(date_text)
        except ValueError:
            continue
        rows.append((day, [float(price) for price in prices[: len(OIL_HISTORY_HEADERS)]]))
    rows.sort(key=lambda row: row[0], reverse=True)
    return rows


def previous_oil_prices(target: dt.date) -> dict[str, float]:
    raw = http_get(
        OIL_HISTORY_URL,
        accept="text/html,application/xhtml+xml",
        timeout=25,
        retries=1,
        headers={"User-Agent": BROWSER_USER_AGENT},
    )
    rows = parse_oil_history(raw.decode("utf-8", errors="replace"))
    for day, prices in rows:
        if day < target:
            return dict(zip(OIL_HISTORY_HEADERS, prices))
    return {}


def normalize_fuel_name(name: object) -> str:
    return clean_inline(name).replace("#", "").replace("号", "").replace(" ", "")


def fetch_oil(target: dt.date) -> tuple[dict | None, str]:
    try:
        data = fetch_sixty_data(
            f"fuel-price?region={urllib.parse.quote(OIL_REGION)}",
            timeout=20,
        )
        if not isinstance(data, dict) or not isinstance(data.get("items"), list):
            raise ValueError("油价返回格式不正确")

        previous: dict[str, float] = {}
        try:
            previous = previous_oil_prices(target)
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"油价历史补抓失败（{type(error).__name__}）。", flush=True)

        items: list[dict] = []
        for row in data.get("items", []):
            if not isinstance(row, dict):
                continue
            name = clean_inline(row.get("name"))
            price = to_float(row.get("price"))
            if not name or price is None:
                continue
            item = {
                "name": name,
                "price": round(price, 4),
                "unit": "元/升",
            }
            previous_price = previous.get(normalize_fuel_name(name))
            if previous_price is not None and previous_price > 0:
                change = price - previous_price
                item["change"] = round(change, 2)
                item["changePct"] = round(change / previous_price * 100, 2)
            items.append(item)

        if not items:
            raise ValueError("油价没有可用条目")

        trend = data.get("trend") if isinstance(data.get("trend"), dict) else {}
        region = clean_inline(data.get("region")) or OIL_REGION
        if region == OIL_REGION:
            region = f"{region}省"

        return {
            "region": region,
            "updated": clean_inline(data.get("updated")),
            "link": parse_url(data.get("link")),
            "nextAdjustment": clean_inline(trend.get("next_adjustment_date")),
            "trend": clean_inline(trend.get("description")),
            "items": items,
        }, "ok"
    except (
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
        RuntimeError,
    ) as error:
        print(f"油价接口不可用（{type(error).__name__}）。", flush=True)
        return None, "error"


def fetch_exchange(target: dt.date) -> tuple[dict | None, str]:
    try:
        data = None
        exchange_status = "ok"
        for attempt in range(3):
            try:
                try:
                    candidate = fetch_sixty_v3("exchange-rate?base=CNY", timeout=20)
                except (
                    RuntimeError,
                    urllib.error.HTTPError,
                    urllib.error.URLError,
                    TimeoutError,
                    OSError,
                    ValueError,
                ) as v3_error:
                    print(f"汇率 v3 接口不可用（{type(v3_error).__name__}），尝试 v2。", flush=True)
                    candidate = fetch_sixty_data("exchange-rate", timeout=20)
                if not isinstance(candidate, dict) or not isinstance(candidate.get("rates"), list):
                    raise ValueError("汇率返回格式不正确")
                updated = parse_source_time(candidate.get("updated"))
                if updated is not None and updated.date() < target:
                    print("汇率接口还是上一日数据，稍后重试。", flush=True)
                    if attempt < 2:
                        time.sleep(2)
                        continue
                    exchange_status = "fallback"
                data = candidate
                break
            except (
                urllib.error.HTTPError,
                urllib.error.URLError,
                TimeoutError,
                OSError,
                ValueError,
                RuntimeError,
            ) as error:
                print(f"汇率接口尝试失败（{type(error).__name__}）。", flush=True)
                if attempt < 2:
                    time.sleep(2)
        if data is None:
            raise ValueError("汇率接口不可用")
        current = {
            clean_inline(item.get("currency")): to_float(item.get("rate"))
            for item in data.get("rates", [])
            if isinstance(item, dict) and clean_inline(item.get("currency"))
        }

        previous: dict[str, float] = {}
        previous_date = None
        previous_day = target - dt.timedelta(days=1)
        try:
            currencies = ",".join(currency for currency, _label, _multiplier in FX_CURRENCIES)
            raw = http_get(
                f"{FRANKFURTER_BASE}/{previous_day.isoformat()}?from=CNY&to={currencies}",
                accept="application/json",
                timeout=20,
                retries=1,
            )
            payload = json.loads(raw.decode("utf-8-sig"))
            if isinstance(payload, dict) and isinstance(payload.get("rates"), dict):
                previous = {
                    str(key).upper(): float(value)
                    for key, value in payload["rates"].items()
                    if isinstance(value, (int, float))
                }
                previous_date = clean_inline(payload.get("date")) or None
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            ValueError,
        ) as error:
            print(f"汇率历史补抓失败（{type(error).__name__}）。", flush=True)

        items: list[dict] = []
        for currency, label, multiplier in FX_CURRENCIES:
            rate = current.get(currency)
            if not rate:
                continue
            converted = 1 / rate * multiplier
            item = {
                "currency": currency,
                "label": label,
                "rate": round(converted, 6),
                "multiplier": multiplier,
                "unit": "元",
            }
            previous_rate = previous.get(currency)
            if previous_rate:
                previous_converted = 1 / previous_rate * multiplier
                change = converted - previous_converted
                item["change"] = round(change, 6)
                item["changePct"] = round(change / previous_converted * 100, 2)
            items.append(item)

        if not items:
            raise ValueError("汇率没有可用条目")

        return {
            "base": clean_inline(data.get("base_code")) or clean_inline(data.get("base")) or "CNY",
            "updated": clean_inline(data.get("updated")),
            "previousDate": previous_date,
            "items": items,
        }, exchange_status
    except (
        urllib.error.HTTPError,
        urllib.error.URLError,
        TimeoutError,
        OSError,
        ValueError,
        RuntimeError,
    ) as error:
        print(f"汇率接口不可用（{type(error).__name__}）。", flush=True)
        return None, "error"


def child_text(element: ET.Element, names: set[str]) -> str:
    for child in list(element):
        local = child.tag.rsplit("}", 1)[-1]
        if local in names:
            value = clean_text("".join(child.itertext()))
            if value:
                return value
    return ""


def child_link(element: ET.Element) -> str:
    for child in list(element):
        if child.tag.rsplit("}", 1)[-1] != "link":
            continue
        if child.text and child.text.strip():
            return child.text.strip()
        href = child.attrib.get("href")
        if href:
            return href.strip()
    return ""


def item_time(element: ET.Element) -> dt.datetime | None:
    value = child_text(element, {"pubDate", "published", "updated"})
    return parse_rss_time(value)


def fetch_rss_stories(spec: FeedSpec, target: dt.date) -> list[dict]:
    raw = http_get(spec.url, accept="application/rss+xml, application/xml, text/xml", retries=1)
    root = ET.fromstring(raw)

    stories: list[dict] = []
    now = local_now()
    for element in root.iter():
        if element.tag.rsplit("}", 1)[-1] not in {"item", "entry"}:
            continue

        title = child_text(element, {"title"})
        link = parse_url(child_link(element))
        if not title or not link:
            continue

        if spec.categories:
            path = urllib.parse.urlparse(link).path
            if not any(f"/{category}/" in path for category in spec.categories):
                continue

        published = item_time(element)
        if published is not None:
            if published > now + dt.timedelta(hours=2):
                continue
            if published < now - dt.timedelta(hours=48):
                continue

        summary = child_text(element, {"description", "summary", "content", "encoded"})
        summary = clean_text(summary)
        if summary == title:
            summary = ""
        summary = truncate(summary, 132)

        stories.append(
            {
                "title": truncate(title, 120),
                "url": link,
                "source": spec.label,
                "summary": summary,
                "publishedAt": iso(published),
                "timeLabel": (
                    published.astimezone(TZ).strftime("%H:%M")
                    if published and published.astimezone(TZ).date() == target
                    else published.astimezone(TZ).strftime("%m-%d %H:%M")
                    if published
                    else None
                ),
            }
        )

    stories.sort(key=lambda story: story.get("publishedAt") or "", reverse=True)
    return stories[:12]


def normalise_title(title: str) -> str:
    title = TITLE_PREFIX_RE.sub("", title.strip())
    return re.sub(r"[^\w\u4e00-\u9fff]", "", title).lower()


def similar_title(left: str, right: str) -> bool:
    left_norm = normalise_title(left)
    right_norm = normalise_title(right)
    if not left_norm or not right_norm:
        return False

    shorter, longer = sorted((left_norm, right_norm), key=len)
    if len(shorter) >= 8 and shorter in longer:
        return True

    if len(shorter) < 6:
        return False

    left_bigrams = {left_norm[index : index + 2] for index in range(max(0, len(left_norm) - 1))}
    right_bigrams = {right_norm[index : index + 2] for index in range(max(0, len(right_norm) - 1))}
    overlap = left_bigrams & right_bigrams
    if len(overlap) < 4:
        return False
    return len(overlap) / min(len(left_bigrams), len(right_bigrams)) >= 0.72


def select_stories(
    groups: list[list[dict]],
    digest: list[str],
    count: int = 6,
) -> list[dict]:
    selected: list[dict] = []
    queues: list[list[dict]] = []

    for group in groups:
        queue = [
            story
            for story in group
            if not any(similar_title(story["title"], line) for line in digest)
        ]
        queues.append(queue)

    while len(selected) < count and any(queues):
        for queue in queues:
            while queue:
                story = queue.pop(0)
                if any(similar_title(story["title"], item["title"]) for item in selected):
                    continue
                selected.append(story)
                break
            if len(selected) >= count:
                break

    return selected


def parse_newsnow_payload(payload: object, source_id: str) -> list[dict]:
    if (
        not isinstance(payload, dict)
        or payload.get("status") not in {"success", "cache"}
        or not isinstance(payload.get("items"), list)
    ):
        raise ValueError(f"NewsNow {source_id} 接口返回格式不正确")
    return [item for item in payload["items"] if isinstance(item, dict)]


def newsnow_items(source_id: str) -> list[dict]:
    headers = {
        "Accept": "application/json",
        "Accept-Language": "zh-CN,zh;q=0.9",
        "Referer": f"{NEWSNOW_BASE}/",
        "Origin": NEWSNOW_BASE,
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
    }
    raw = http_get(
        f"{NEWSNOW_BASE}/api/s?id={source_id}",
        accept="application/json",
        timeout=20,
        retries=1,
        headers=headers,
    )
    payload = json.loads(raw.decode("utf-8-sig"))
    return parse_newsnow_payload(payload, source_id)


def fetch_weibo_newsnow() -> list[dict]:
    items: list[dict] = []
    for entry in newsnow_items("weibo"):
        title = clean_text(entry.get("title"))
        link = parse_url(entry.get("url") or entry.get("mobileUrl"))
        if not title or not link:
            continue
        items.append({"title": title, "url": link, "hotValue": None})
        if len(items) >= 10:
            break

    if len(items) < 5:
        raise ValueError("NewsNow 微博条数过少")
    return items


def fetch_newsnow_world(target: dt.date) -> list[dict]:
    stories: list[dict] = []
    for entry in newsnow_items("cankaoxiaoxi"):
        if not isinstance(entry, dict):
            continue
        title = clean_text(entry.get("title"))
        link = parse_url(entry.get("url"))
        if not title or not link:
            continue

        extra = entry.get("extra") if isinstance(entry.get("extra"), dict) else {}
        published: dt.datetime | None = None
        timestamp = extra.get("date") if isinstance(extra, dict) else None
        if isinstance(timestamp, (int, float)):
            published = dt.datetime.fromtimestamp(timestamp / 1000, tz=dt.timezone.utc).astimezone(TZ)
        elif isinstance(timestamp, str):
            try:
                published = dt.datetime.fromtimestamp(int(timestamp) / 1000, tz=dt.timezone.utc).astimezone(TZ)
            except ValueError:
                published = parse_rss_time(timestamp)

        stories.append(
            {
                "title": truncate(title, 120),
                "url": link,
                "source": "参考消息",
                "summary": "",
                "publishedAt": iso(published),
                "timeLabel": (
                    published.astimezone(TZ).strftime("%H:%M")
                    if published and published.astimezone(TZ).date() == target
                    else published.astimezone(TZ).strftime("%m-%d %H:%M")
                    if published
                    else None
                ),
            }
        )
        if len(stories) >= 12:
            break

    if len(stories) < 3:
        raise ValueError("参考消息条数过少")
    return stories


def fetch_all_feeds(target: dt.date) -> dict[str, list[dict]]:
    groups: dict[str, list[dict]] = {"domestic": [], "international": []}

    tasks: list[tuple[FeedSpec, str]] = []
    for group_name, specs in MENU.items():
        tasks.extend((spec, group_name) for spec in specs)

    with concurrent.futures.ThreadPoolExecutor(max_workers=len(tasks) + 1) as pool:
        future_map = {
            pool.submit(fetch_rss_stories, spec, target): (spec, group_name)
            for spec, group_name in tasks
        }
        world_future = pool.submit(fetch_newsnow_world, target)

        for future in concurrent.futures.as_completed(future_map):
            spec, group_name = future_map[future]
            try:
                groups[group_name].append(future.result())
            except Exception as error:  # noqa: BLE001 - a bad feed must not kill the issue
                print(f"{spec.label} 抓取失败：{error}", flush=True)

        try:
            groups["international"].append(world_future.result())
        except Exception as error:  # noqa: BLE001 - optional extra world source
            print(f"参考消息抓取失败：{error}", flush=True)

    return groups


def generate_issue(target: dt.date, digest: dict, previous: dict | None) -> dict:
    print("正在抓取微博热榜、段子和新闻源…", flush=True)

    weibo_status = "ok"
    try:
        weibo = fetch_weibo()
    except Exception as error:  # noqa: BLE001 - fall back to NewsNow before giving up
        print(f"60s 微博接口不可用（{error}），尝试备用接口。", flush=True)
        try:
            weibo = fetch_weibo_newsnow()
            weibo_status = "fallback"
        except Exception as fallback_error:  # noqa: BLE001
            print(f"微博热榜备用接口也不可用（{fallback_error}）。", flush=True)
            weibo = []
            weibo_status = "error"

    previous_joke = None
    previous_hitokoto = None
    if isinstance(previous, dict):
        previous_joke_data = previous.get("joke")
        if isinstance(previous_joke_data, dict):
            previous_joke = previous_joke_data.get("text")
        previous_quote = previous.get("hitokoto")
        if isinstance(previous_quote, dict):
            previous_hitokoto = previous_quote.get("text")

    joke, joke_status = fetch_joke(target, previous_joke)

    feed_groups = fetch_all_feeds(target)
    domestic = select_stories(feed_groups.get("domestic", []), digest["digest"], 6)
    international = select_stories(
        feed_groups.get("international", []),
        digest["digest"],
        6,
    )

    print("正在抓取历史上的今天、三地天气、必应壁纸和每日一言…", flush=True)
    history, history_status = fetch_history(target)
    weather, weather_status = fetch_weather(target)
    hitokoto, hitokoto_status = fetch_hitokoto(target, previous_hitokoto)
    bing, bing_status = fetch_bing()

    print("正在抓取资讯频道、油价、汇率和金价…", flush=True)
    channels, channels_status = fetch_channels(target)
    print("正在抓取微博文娱榜和要闻榜…", flush=True)
    weibo_entertainment: list[dict] = []
    try:
        weibo_entertainment = fetch_weibo_entertainment()
    except Exception as error:  # noqa: BLE001 - optional board
        print(f"微博文娱榜抓取失败（{type(error).__name__}）。", flush=True)
    try:
        headlines = fetch_weibo_headlines()
    except Exception as error:  # noqa: BLE001 - optional channel
        print(f"微博要闻榜抓取失败（{type(error).__name__}）。", flush=True)
        headlines = []
    if headlines:
        channels["headlines"] = {
            "label": "要闻榜",
            "views": [{"key": "hot", "label": "要闻榜", "items": headlines}],
        }
    elif channels_status == "ok":
        channels_status = "partial"

    if isinstance(previous, dict) and isinstance(previous.get("channels"), dict):
        used_channel_fallback = False
        for channel_key, old_channel in previous["channels"].items():
            if not isinstance(old_channel, dict):
                continue
            old_views = old_channel.get("views")
            if not isinstance(old_views, list):
                continue
            current_channel = channels.get(channel_key)
            if not isinstance(current_channel, dict):
                channels[channel_key] = old_channel
                used_channel_fallback = True
                continue
            current_views = current_channel.setdefault("views", [])
            existing_keys = {
                view.get("key")
                for view in current_views
                if isinstance(view, dict)
            }
            for old_view in old_views:
                if (
                    isinstance(old_view, dict)
                    and old_view.get("key") not in existing_keys
                ):
                    current_views.append(old_view)
                    used_channel_fallback = True
        if used_channel_fallback and channels_status == "ok":
            channels_status = "partial"

    oil, oil_status = fetch_oil(target)
    exchange, exchange_status = fetch_exchange(target)
    gold, silver, gold_status = fetch_gold(exchange, previous)
    copper, copper_status = fetch_copper()

    sources = [
        {
            "id": "60s",
            "label": "60s 日报",
            "status": digest["source_status"],
        },
        {
            "id": "domestic",
            "label": "国内新闻",
            "status": "ok" if domestic else "error",
        },
        {
            "id": "international",
            "label": "国外新闻",
            "status": "ok" if international else "error",
        },
        {
            "id": "weibo",
            "label": "微博热榜",
            "status": weibo_status,
        },
        {
            "id": "joke",
            "label": "每日段子",
            "status": joke_status,
        },
        {
            "id": "history",
            "label": "历史上的今天",
            "status": history_status,
        },
        {
            "id": "weather",
            "label": "三地天气",
            "status": weather_status,
        },
        {
            "id": "hitokoto",
            "label": "每日一言",
            "status": hitokoto_status,
        },
        {
            "id": "bing",
            "label": "今日壁纸",
            "status": bing_status,
        },
        {
            "id": "channels",
            "label": "资讯频道",
            "status": channels_status,
        },
        {
            "id": "gold",
            "label": "金价",
            "status": gold_status,
        },
        {
            "id": "silver",
            "label": "银价",
            "status": "ok" if silver else "error",
        },
        {
            "id": "copper",
            "label": "铜价",
            "status": copper_status,
        },
        {
            "id": "oil",
            "label": "陕西油价",
            "status": oil_status,
        },
        {
            "id": "exchange",
            "label": "汇率",
            "status": exchange_status,
        },
    ]

    issue = {
        "version": 1,
        "date": target.isoformat(),
        "weekday": digest["weekday"],
        "lunar": digest["lunar"],
        "digest": digest["digest"],
        "domestic": domestic,
        "international": international,
        "weibo": weibo,
        "joke": joke,
        "image": digest["image"],
        "sourceUpdatedAt": digest["source_updated_at"],
        "sourceUpdatedLabel": digest["source_updated_label"],
        "generatedAt": now_iso(),
        "sources": sources,
    }

    if digest.get("tip"):
        issue["tip"] = digest["tip"]
    if history is not None:
        issue["history"] = history
    if weather:
        issue["weather"] = weather
    if hitokoto is not None:
        issue["hitokoto"] = hitokoto
    if bing is not None:
        issue["bing"] = bing
    if channels:
        issue["channels"] = channels
    if weibo_entertainment:
        issue["weiboEntertainment"] = weibo_entertainment
    if gold is not None:
        issue["gold"] = gold
    if silver is not None:
        issue["silver"] = silver
    if copper is not None:
        issue["copper"] = copper
    if oil is not None:
        issue["oil"] = oil
    if exchange is not None:
        issue["exchange"] = exchange
    return issue


def write_light_pool(pool: dict) -> None:
    ARCHIVE_LIGHT_DIR.mkdir(parents=True, exist_ok=True)
    atomic_write_json(ARCHIVE_LIGHT_DIR / f"{pool['date']}.json", pool)
    current = read_json(LIGHT_POOL_FILE)
    if (
        not isinstance(current, dict)
        or not isinstance(current.get("date"), str)
        or current["date"] <= pool["date"]
    ):
        atomic_write_json(LIGHT_POOL_FILE, pool)


def rebuild_archive_index() -> None:
    entries = []
    for path in ARCHIVE_DIR.glob("*.json"):
        if path.name == "index.json":
            continue
        issue = read_json(path)
        if not isinstance(issue, dict):
            continue
        date = issue.get("date")
        weekday = issue.get("weekday")
        if not isinstance(date, str) or not isinstance(weekday, str):
            continue
        entries.append(
            {
                "date": date,
                "weekday": weekday,
                "generatedAt": issue.get("generatedAt") or "",
            }
        )

    entries.sort(key=lambda entry: entry["date"], reverse=True)
    atomic_write_json(
        ARCHIVE_INDEX,
        {"generatedAt": now_iso(), "issues": entries},
    )


def write_issue(issue: dict) -> None:
    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
    atomic_write_json(ARCHIVE_DIR / f"{issue['date']}.json", issue)

    current_latest = read_json(LATEST_FILE)
    if (
        not isinstance(current_latest, dict)
        or not isinstance(current_latest.get("date"), str)
        or current_latest["date"] <= issue["date"]
    ):
        atomic_write_json(LATEST_FILE, issue)

    rebuild_archive_index()


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch one Turtle60s issue.")
    parser.add_argument(
        "--max-wait-minutes",
        type=int,
        default=0,
        help="How long to keep checking for today's 60s digest (0 = once).",
    )
    parser.add_argument(
        "--poll-seconds",
        type=int,
        default=600,
        help="Seconds between 60s checks while waiting.",
    )
    parser.add_argument(
        "--wait-until",
        default=None,
        help="Optional HH:MM in Asia/Shanghai; wait until this time before checking.",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Check once and fail if today's digest is not ready.",
    )
    args = parser.parse_args()

    target = local_now().date()
    max_wait = 0 if args.once else args.max_wait_minutes

    print(
        f"目标日期 {target.isoformat()}，开始等待当天 60 秒内容…",
        flush=True,
    )
    digest = wait_for_digest(
        target,
        max_wait_minutes=max_wait,
        poll_seconds=max(5, args.poll_seconds),
        wait_until=args.wait_until,
    )

    previous = read_json(LATEST_FILE)
    issue = generate_issue(
        target,
        digest,
        previous if isinstance(previous, dict) else None,
    )
    write_issue(issue)

    previous_light = read_json(LIGHT_POOL_FILE)
    light_pool = build_light_pool(
        target,
        previous_light if isinstance(previous_light, dict) else None,
    )
    write_light_pool(light_pool)
    pool_counts = ", ".join(
        f"{key} {len(value)}"
        for key, value in light_pool["pools"].items()
        if value
    )
    print(
        f"已写入 {LATEST_FILE.relative_to(ROOT)}："
        f"国内 {len(issue['domestic'])} 条，国外 {len(issue['international'])} 条，"
        f"微博 {len(issue['weibo'])} 条。",
        flush=True,
    )
    print(f"已写入 {LIGHT_POOL_FILE.relative_to(ROOT)}：{pool_counts}", flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
    except SystemExit:
        raise
    except Exception as error:  # noqa: BLE001 - CI needs a readable failure
        print(f"抓取失败：{error}", file=sys.stderr)
        sys.exit(1)
