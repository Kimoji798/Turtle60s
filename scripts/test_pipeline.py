#!/usr/bin/env python3
"""Small, network-free checks for the Turtle60s data pipeline."""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import fetch_issue
import notify


class PipelineTests(unittest.TestCase):
    def test_normalize_60s_requires_todays_date(self) -> None:
        target = dt.date(2026, 12, 21)
        payload = {
            "data": {
                "date": target.isoformat(),
                "news": [f"第 {index} 条新闻" for index in range(15)],
                "created": "2026/12/21 08:11",
                "updated": "2026/12/21 08:11",
            }
        }
        result = fetch_issue.normalize_60s(payload, target, "test")
        self.assertIsNotNone(result)
        self.assertEqual(len(result["digest"]), 15)
        self.assertEqual(result["source_updated_label"], "08:11")

        payload["data"]["date"] = "2026-12-20"
        self.assertIsNone(fetch_issue.normalize_60s(payload, target, "test"))

        static_payload = {
            "date": target.isoformat(),
            "news": [f"静态第 {index} 条" for index in range(15)],
            "created": "2026/12/21 08:11",
            "updated": "2026/12/21 08:11",
            "image": "https://example.com/2026-12-21.png",
        }
        static_result = fetch_issue.normalize_60s(static_payload, target, "static")
        self.assertIsNotNone(static_result)
        self.assertEqual(len(static_result["digest"]), 15)
        self.assertEqual(static_result["weekday"], "星期一")
        self.assertEqual(static_result["image"], "https://example.com/2026-12-21.png")

    def test_similar_title_handles_prefix_and_wording(self) -> None:
        self.assertTrue(
            fetch_issue.similar_title(
                "外媒：以色列反政府抗议变成严重骚乱",
                "以色列反政府抗议变成严重骚乱",
            )
        )
        self.assertFalse(
            fetch_issue.similar_title(
                "美国纽约一医院被曝给孕妇开药",
                "菲律宾总统提名副总统",
            )
        )

    def test_select_stories_alternates_and_avoids_digest(self) -> None:
        digest = ["外交部：中方坚决反对美方泛化国家安全"]
        groups = [
            [
                {"title": "外交部：中方坚决反对美方泛化国家安全"},
                {"title": "中国新闻网第一条"},
                {"title": "中国新闻网第二条"},
            ],
            [
                {"title": "界面新闻第一条"},
                {"title": "界面新闻第二条"},
            ],
        ]
        stories = fetch_issue.select_stories(groups, digest, 4)
        self.assertEqual([story["title"] for story in stories], [
            "中国新闻网第一条",
            "界面新闻第一条",
            "中国新闻网第二条",
            "界面新闻第二条",
        ])

    def test_notification_body_has_required_parts(self) -> None:
        issue = {
            "date": "2026-12-21",
            "sourceUpdatedLabel": "08:11",
            "digest": ["头条一", "头条二", "头条三", "头条四"],
            "domestic": [{"title": "国内"}],
            "international": [{"title": "国际"}],
            "weibo": [{"title": "热榜"}],
            "joke": {"text": "一个段子"},
        }
        title, body = notify.build_message(issue, "https://example.com/")
        self.assertEqual(title, "Turtle60s · 12月21日已更新")
        self.assertIn("头条一", body)
        self.assertNotIn("头条四", body)
        self.assertIn("[打开完整日报](https://example.com/)", body)
        self.assertIn("今日段子", body)

    def test_newsnow_cache_status_is_accepted(self) -> None:
        items = fetch_issue.parse_newsnow_payload(
            {"status": "cache", "items": [{"title": "示例"}]},
            "weibo",
        )
        self.assertEqual(items, [{"title": "示例"}])
        with self.assertRaises(ValueError):
            fetch_issue.parse_newsnow_payload({"status": "error"}, "weibo")

    def test_serverchan_rejects_non_turbo_key_before_network(self) -> None:
        ok, message = notify.send_serverchan("not-a-turbo-key", "t", "d")
        self.assertFalse(ok)
        self.assertIn("SCT", message)

    def test_serverchan_post_uses_configured_endpoint(self) -> None:
        received: dict[str, str] = {}

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
                length = int(self.headers.get("Content-Length", "0"))
                received["path"] = self.path
                received["body"] = self.rfile.read(length).decode("utf-8")
                payload = b'{"code":0,"message":"ok"}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, *args: object) -> None:
                return

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        previous = os.environ.get("SERVERCHAN_ENDPOINT")

        try:
            os.environ["SERVERCHAN_ENDPOINT"] = f"http://127.0.0.1:{server.server_port}"
            ok, message = notify.send_serverchan("SCTtest-key", "测试标题", "**测试正文**")
        finally:
            if previous is None:
                os.environ.pop("SERVERCHAN_ENDPOINT", None)
            else:
                os.environ["SERVERCHAN_ENDPOINT"] = previous
            server.shutdown()
            server.server_close()

        self.assertTrue(ok, message)
        self.assertEqual(received["path"], "/SCTtest-key.send")
        form = urllib.parse.parse_qs(received["body"])
        self.assertEqual(form["title"], ["测试标题"])
        self.assertEqual(form["desp"], ["**测试正文**"])

    def test_fallback_joke_pool_is_not_repeating_previous(self) -> None:
        pool = fetch_issue.read_joke_pool()
        self.assertGreaterEqual(len(pool), 20)
        target = dt.date(2026, 12, 21)
        picked = fetch_issue.fallback_joke(target, pool[0])
        self.assertNotEqual(picked["text"], pool[0])

    def test_checked_in_latest_issue_shape(self) -> None:
        if not fetch_issue.LATEST_FILE.exists():
            self.skipTest("latest.json is not present")
        issue = json.loads(fetch_issue.LATEST_FILE.read_text(encoding="utf-8"))
        self.assertRegex(issue["date"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertGreaterEqual(len(issue["digest"]), 10)
        self.assertTrue(issue["weekday"].startswith("星期"))
        self.assertTrue(issue["joke"]["text"])
        self.assertTrue(issue["image"].startswith("https://"))
        self.assertEqual(len(issue["sources"]), 5)
        self.assertLessEqual(len(issue["domestic"]), 6)
        self.assertLessEqual(len(issue["international"]), 6)

        for section in ("domestic", "international"):
            titles = [story["title"] for story in issue[section]]
            for index, title in enumerate(titles):
                for other in titles[index + 1 :]:
                    self.assertFalse(
                        fetch_issue.similar_title(title, other),
                        f"重复的新闻标题：{title} / {other}",
                    )
            for story in issue[section]:
                self.assertTrue(story["url"].startswith("https://"))
                self.assertTrue(story["source"])


if __name__ == "__main__":
    unittest.main()
