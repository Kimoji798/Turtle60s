#!/usr/bin/env python3
"""Fetch one morning issue of Turtle60s and write the static data files.

The script deliberately waits for the current day's 60s digest: the upstream
project normally updates in the morning, but the exact time moves around.  A
push must never claim that yesterday's digest is today's.
"""

from __future__ import annotations

import argparse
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
LATEST_FILE = DATA_DIR / "latest.json"
ARCHIVE_INDEX = ARCHIVE_DIR / "index.json"
JOKES_FILE = Path(__file__).resolve().parent / "fallback_jokes.json"

TZ = ZoneInfo("Asia/Shanghai")
USER_AGENT = "Turtle60s/1.0 (+https://github.com/Kimoji798/Turtle60s)"
WEEKDAYS = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]

API_BASE = os.environ.get("SIXTY_API_BASE", "https://60s.viki.moe").rstrip("/")
RAW_60S_BASE = os.environ.get(
    "SIXTY_RAW_BASE",
    "https://raw.githubusercontent.com/vikiboss/60s-static-host/main/static/60s",
).rstrip("/")
NEWSNOW_BASE = os.environ.get("NEWSNOW_BASE", "https://newsnow.busiyi.world").rstrip("/")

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

    # The API wraps the record in {"data": ...}; the official static host serves
    # the same record at the top level. Accept both shapes.
    nested = payload.get("data")
    data = nested if isinstance(nested, dict) else payload
    if data.get("date") != target.isoformat():
        return None

    news = [
        clean_text(item)
        for item in (data.get("news") or [])
        if clean_text(item)
    ]
    if len(news) < 10:
        return None

    source_time = (
        parse_source_time(data.get("updated"))
        or parse_source_time(data.get("created"))
    )
    if source_time is not None:
        if source_time.date() != target:
            source_time = None

    created_at = data.get("updated_at") or data.get("created_at")
    if source_time is None and isinstance(created_at, (int, float)):
        source_time = dt.datetime.fromtimestamp(created_at / 1000, tz=dt.timezone.utc).astimezone(TZ)
        if source_time.date() != target:
            source_time = None

    label = source_time.strftime("%H:%M") if source_time else None

    return {
        "date": target.isoformat(),
        "digest": news,
        "weekday": clean_text(data.get("day_of_week")) or weekday_for(target),
        "lunar": clean_text(data.get("lunar_date")),
        "image": parse_url(data.get("image")) or parse_url(data.get("cover")),
        "source_updated_at": iso(source_time),
        "source_updated_label": label,
        "source_status": "ok",
        "source_detail": fallback_source,
    }


def fetch_60s(target: dt.date) -> dict | None:
    """Return today's digest, using the official static host if the API is limited."""

    global API_BACKOFF_UNTIL

    api_url = f"{API_BASE}/v2/60s"
    if API_BACKOFF_UNTIL is None or local_now() >= API_BACKOFF_UNTIL:
        try:
            raw = http_get(
                api_url,
                accept="application/json",
                timeout=15,
                retries=0,
                headers={"Cache-Control": "no-cache"},
            )
            parsed = json.loads(raw.decode("utf-8-sig"))
            digest = normalize_60s(parsed, target, "60s API")
            if digest is not None:
                return digest
            print("60s API 返回的数据还不是今天这一期，继续等待。", flush=True)
        except urllib.error.HTTPError as error:
            print(f"60s API 暂时不可用（HTTP {error.code}），改查官方静态数据。", flush=True)
            if error.code in {403, 429}:
                API_BACKOFF_UNTIL = local_now() + dt.timedelta(minutes=30)
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            print(f"60s API 暂时不可用（{type(error).__name__}），改查官方静态数据。", flush=True)
            API_BACKOFF_UNTIL = local_now() + dt.timedelta(minutes=10)

    raw_url = f"{RAW_60S_BASE}/{target.isoformat()}.json"
    try:
        raw = http_get(
            raw_url,
            accept="application/json",
            timeout=15,
            retries=0,
            headers={"Cache-Control": "no-cache"},
        )
        parsed = json.loads(raw.decode("utf-8-sig"))
    except urllib.error.HTTPError as error:
        if error.code != 404:
            print(f"60s 静态数据暂时不可用（HTTP {error.code}）。", flush=True)
        return None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
        print(f"60s 静态数据暂时不可用（{type(error).__name__}）。", flush=True)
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
    if isinstance(previous, dict):
        previous_joke_data = previous.get("joke")
        if isinstance(previous_joke_data, dict):
            previous_joke = previous_joke_data.get("text")

    joke, joke_status = fetch_joke(target, previous_joke)

    feed_groups = fetch_all_feeds(target)
    domestic = select_stories(feed_groups.get("domestic", []), digest["digest"], 6)
    international = select_stories(
        feed_groups.get("international", []),
        digest["digest"],
        6,
    )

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
    ]

    return {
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

    print(
        f"已写入 {LATEST_FILE.relative_to(ROOT)}："
        f"国内 {len(issue['domestic'])} 条，国外 {len(issue['international'])} 条，"
        f"微博 {len(issue['weibo'])} 条。",
        flush=True,
    )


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
