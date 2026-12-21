#!/usr/bin/env python3
"""Send today's Turtle60s issue to WeChat through Server酱 Turbo."""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
LATEST_FILE = ROOT / "public" / "data" / "latest.json"
TZ = ZoneInfo("Asia/Shanghai")
DEFAULT_SITE_URL = "https://kimoji798.github.io/Turtle60s/"
SERVERCHAN_TURBO_ENDPOINT = "https://sctapi.ftqq.com"


def local_now() -> dt.datetime:
    return dt.datetime.now(TZ)


def read_latest() -> dict:
    return json.loads(LATEST_FILE.read_text(encoding="utf-8"))


def date_label(value: str) -> str:
    _, month, day = value.split("-")
    return f"{int(month)}月{int(day)}日"


def wait_until(value: str, target: dt.date) -> None:
    hour, minute = (int(part) for part in value.split(":"))
    wait_at = dt.datetime.combine(target, dt.time(hour, minute), tzinfo=TZ)
    while local_now() < wait_at:
        remaining = (wait_at - local_now()).total_seconds()
        time.sleep(min(30, max(1, remaining)))


def build_message(issue: dict, site_url: str) -> tuple[str, str]:
    date_text = date_label(issue["date"])
    source_time = issue.get("sourceUpdatedLabel")
    title = f"Turtle60s · {date_text}已更新"

    lines = [
        f"**今天的 60 秒已更新{('（' + source_time + '）') if source_time else ''}**",
        "",
    ]
    for index, line in enumerate(issue.get("digest", [])[:3], start=1):
        lines.append(f"{index}. {line}")
    lines.append("")

    domestic = len(issue.get("domestic") or [])
    international = len(issue.get("international") or [])
    weibo = len(issue.get("weibo") or [])
    counts = []
    if domestic:
        counts.append(f"国内 {domestic} 条")
    if international:
        counts.append(f"国外 {international} 条")
    if weibo:
        counts.append(f"微博热榜 {weibo} 条")
    if counts:
        lines.append(" · ".join(counts))
        lines.append("")

    joke = issue.get("joke") or {}
    joke_text = (joke.get("text") or "").strip()
    if joke_text:
        lines.append(f"> 今日段子：{joke_text}")
        lines.append("")

    lines.append(f"[打开完整日报]({site_url})")
    lines.append("")
    lines.append("每天 7 点后，等今天的 60 秒更新完成再推给你；源站更新晚会自动顺延。")

    return title, "\n".join(lines)


def send_serverchan(sendkey: str, title: str, desp: str) -> tuple[bool, str]:
    if not sendkey.startswith("SCT"):
        return False, "请使用 Server酱 Turbo 的 SendKey（以 SCT 开头）。"

    endpoint = os.environ.get("SERVERCHAN_ENDPOINT", SERVERCHAN_TURBO_ENDPOINT).rstrip("/")
    url = f"{endpoint}/{sendkey}.send"
    body = urllib.parse.urlencode({"title": title, "desp": desp}).encode("utf-8")

    last_error = ""
    for attempt in range(3):
        try:
            request = urllib.request.Request(
                url,
                data=body,
                method="POST",
                headers={
                    "Accept": "application/json",
                    "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
                    "User-Agent": "Turtle60s/1.0",
                },
            )
            with urllib.request.urlopen(request, timeout=20) as response:
                raw = response.read().decode("utf-8", errors="replace")
            payload = json.loads(raw)
            if payload.get("code") == 0:
                return True, "Server酱已受理"
            last_error = str(payload.get("message") or payload.get("code") or "未知错误")
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            last_error = str(error)

        if attempt < 2:
            time.sleep(3 * (attempt + 1))

    return False, last_error or "Server酱推送失败"


def main() -> None:
    parser = argparse.ArgumentParser(description="Send the daily Server酱 notification.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the message instead of sending it.",
    )
    parser.add_argument(
        "--not-before",
        default=None,
        help="Optional HH:MM in Asia/Shanghai; do not send before this time.",
    )
    parser.add_argument(
        "--site-url",
        default=os.environ.get("SITE_URL", DEFAULT_SITE_URL),
        help="Public URL of the Turtle60s page.",
    )
    args = parser.parse_args()

    try:
        issue = read_latest()
    except (OSError, json.JSONDecodeError) as error:
        print(f"读取日报失败：{error}", file=sys.stderr)
        sys.exit(1)

    today = local_now().date()
    if issue.get("date") != today.isoformat():
        print(
            f"最新一期是 {issue.get('date')}，还不是今天的 {today.isoformat()}。"
            "不发送推送。",
            flush=True,
        )
        return

    if len(issue.get("digest") or []) < 10:
        print("今天的 60 秒内容不完整，不发送推送。", file=sys.stderr)
        sys.exit(1)

    if args.not_before and not args.dry_run:
        wait_until(args.not_before, today)

    site_url = args.site_url.rstrip("/") + "/"
    title, desp = build_message(issue, site_url)

    if args.dry_run:
        print(f"标题：{title}\n")
        print(desp)
        return

    sendkey = os.environ.get("SERVERCHAN_SENDKEY", "").strip()
    if not sendkey:
        print("缺少 SERVERCHAN_SENDKEY 环境变量，尚未发送微信推送。", file=sys.stderr)
        sys.exit(1)

    ok, message = send_serverchan(sendkey, title, desp)
    if not ok:
        print(f"微信推送失败：{message}", file=sys.stderr)
        sys.exit(1)

    print(f"微信推送已发送：{message}", flush=True)


if __name__ == "__main__":
    main()
