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
import xml.etree.ElementTree as ET
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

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
                "tip": "测试微语",
            }
        }
        result = fetch_issue.normalize_60s(payload, target, "test")
        self.assertIsNotNone(result)
        self.assertEqual(len(result["digest"]), 15)
        self.assertEqual(result["source_updated_label"], "08:11")
        self.assertEqual(result["tip"], "测试微语")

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

    def test_normalize_60s_v3_camel_case_and_link_items(self) -> None:
        target = dt.date(2026, 12, 29)
        payload = {
            "date": target.isoformat(),
            "news": [
                {"title": f"第 {index} 条 v3 新闻", "url": f"https://example.com/{index}"}
                for index in range(15)
            ],
            "updated": "2026-12-29 07:31:53",
            "updatedAt": 1798500713000,
            "dayOfWeek": "星期二",
            "lunarDate": "丙午年十一月二十一",
            "image": "https://example.com/2026-12-29.png",
            "tip": "v3 微语",
        }
        result = fetch_issue.normalize_60s(payload, target, "v3 test")
        self.assertIsNotNone(result)
        self.assertEqual(len(result["digest"]), 15)
        self.assertEqual(result["digest"][0], "第 0 条 v3 新闻")
        self.assertEqual(result["weekday"], "星期二")
        self.assertEqual(result["lunar"], "丙午年十一月二十一")
        self.assertEqual(result["source_updated_label"], "07:31")
        self.assertEqual(result["tip"], "v3 微语")

    def test_normalize_gold_v3_camel_case(self) -> None:
        payload = {
            "date": "2026-12-29",
            "metals": [
                {
                    "name": "今日金价",
                    "sellPrice": "773.2",
                    "todayPrice": "776.2",
                    "highPrice": "779.34",
                    "lowPrice": "773.36",
                    "unit": "元/克",
                    "updated": "2026-12-29 11:34:06",
                }
            ],
            "stores": [{"brand": "周大福", "product": "黄金饰品", "price": "1091", "unit": "元/克"}],
            "banks": [],
            "recycle": [],
        }
        result = fetch_issue.normalize_gold(payload)
        self.assertIsNotNone(result)
        self.assertEqual(result["metals"][0]["sellPrice"], "773.2")
        self.assertEqual(result["stores"][0]["brand"], "周大福")
        self.assertEqual(result["date"], "2026-12-29")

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

    def test_history_parser_strips_html_and_sorts(self) -> None:
        payload = {
            "12": {
                "1221": [
                    {
                        "year": "1954",
                        "title": "<a href='https://example.com/a'>重要事件</a>",
                        "desc": "<b>描述</b>",
                        "link": "https://example.com/a",
                        "type": "event",
                    },
                    {
                        "year": "1900",
                        "title": "更早事件",
                        "desc": "描述二",
                        "link": "https://example.com/b",
                        "type": "birth",
                    },
                ]
            }
        }
        result = fetch_issue.normalize_history_payload(payload, dt.date(2026, 12, 21))
        self.assertIsNotNone(result)
        self.assertEqual(result["date"], "12-21")
        self.assertEqual([item["year"] for item in result["items"]], ["1900", "1954"])
        self.assertEqual(result["items"][1]["title"], "重要事件")
        self.assertEqual(result["items"][1]["description"], "描述")

    def test_bing_payload_builds_cover_urls(self) -> None:
        payload = {
            "images": [
                {
                    "title": "班夫的美景",
                    "urlbase": "/th?id=OHR.BNPsunrise_ZH-CN",
                    "copyright": "版权信息",
                }
            ]
        }
        result = fetch_issue.normalize_bing_payload(payload)
        self.assertIsNotNone(result)
        self.assertEqual(result["title"], "班夫的美景")
        self.assertEqual(
            result["cover"],
            "https://bing.com/th?id=OHR.BNPsunrise_ZH-CN_1920x1080.jpg",
        )
        self.assertEqual(
            result["cover4k"],
            "https://bing.com/th?id=OHR.BNPsunrise_ZH-CN_UHD.jpg",
        )

    def test_changya_piece_parser(self) -> None:
        item = {
            "songName": "测试歌",
            "artist": "原唱者",
            "nickname": "翻唱者",
            "audioDuration": 29183,
            "lyric": "第一行\n第二行",
            "audioUrl": "http%3A%2F%2Fexample.com%2Fa.mp3%3Fx%3D1",
            "ugcId": "abc",
        }
        result = fetch_issue.normalize_changya_piece(item)
        self.assertIsNotNone(result)
        self.assertEqual(result["title"], "测试歌")
        self.assertEqual(result["body"], "原唱：原唱者")
        self.assertIn("时长 0:29", result["meta"])
        self.assertEqual(result["audioUrl"], "https://example.com/a.mp3?x=1")
        self.assertEqual(result["link"], "https://m.singduck.cn/user-piece/cont_abc")
        self.assertEqual(result["extra"], "第一行\n第二行")

    def test_weather_forecast_parser(self) -> None:
        payload = {
            "daily": {
                "time": [
                    "2026-12-21",
                    "2026-12-22",
                    "2026-12-23",
                    "2026-12-24",
                    "2026-12-25",
                    "2026-12-26",
                ],
                "weather_code": [3, 3, 2, 1, 0, 71],
                "temperature_2m_max": [1, 4.6, 6.3, 6.6, 3.2, 3.9],
                "temperature_2m_min": [-2, -5.4, -2.5, -0.1, -2.9, -4.3],
            }
        }
        forecast = fetch_issue.normalize_weather_forecast(payload, dt.date(2026, 12, 21))
        self.assertEqual(len(forecast), 5)
        self.assertEqual(forecast[0]["date"], "2026-12-22")
        self.assertEqual(forecast[0]["weekday"], "周二")
        self.assertEqual(forecast[0]["condition"], "阴")
        self.assertEqual(forecast[0]["high"], 4)

    def test_weather_parser_picks_todays_forecast(self) -> None:
        city = {"name": "绥德", "province": "陕西省", "city": "榆林市", "county": "绥德县"}
        payload = {
            "status": 200,
            "data": {
                "observe": {
                    "degree": "-5",
                    "humidity": "65",
                    "weather": "晴",
                    "wind_direction_name": "北风",
                    "wind_power": "1-3",
                    "update_time": "202612212025",
                    "weather_url": "https://example.com/weather.png",
                },
                "forecast_24h": [
                    {
                        "time": "2026-12-20",
                        "min_degree": "-10",
                        "max_degree": "0",
                        "aqi": 99,
                        "aqi_name": "良",
                    },
                    {
                        "time": "2026-12-21",
                        "min_degree": "-14",
                        "max_degree": "-1",
                        "aqi": 55,
                        "aqi_name": "良",
                    },
                ],
            },
        }
        result = fetch_issue.normalize_weather_payload(
            payload,
            city,
            dt.date(2026, 12, 21),
        )
        self.assertIsNotNone(result)
        self.assertEqual(result["name"], "绥德")
        self.assertEqual(result["high"], -1)
        self.assertEqual(result["low"], -14)
        self.assertEqual(result["aqi"], 55)
        self.assertEqual(result["updated"], "20:25")
        self.assertEqual(result["updatedAt"], "2026-12-21T20:25:00+08:00")

    def test_notification_body_has_life_sections(self) -> None:
        issue = {
            "date": "2026-12-21",
            "digest": ["头条"],
            "weather": [
                {
                    "name": "西安",
                    "temperature": 0,
                    "condition": "多云",
                    "low": -2,
                    "high": 3,
                }
            ],
            "history": {
                "items": [{"year": "1897", "title": "罗家伦出生"}],
            },
            "hitokoto": {"text": "一句话"},
            "bing": {"title": "班夫的美景"},
        }
        title, body = notify.build_message(issue, "https://example.com/")
        self.assertEqual(title, "Turtle60s · 12月21日已更新")
        self.assertIn("今日生活", body)
        self.assertIn("西安 0°C 多云（-2~3°C）", body)
        self.assertIn("1897年 罗家伦出生", body)
        self.assertIn("一句话", body)
        self.assertIn("班夫的美景", body)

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

    def test_pick_pool_indices_are_deterministic_and_unique(self) -> None:
        target = dt.date(2026, 12, 21)
        first = fetch_issue.pick_pool_indices(20, target, 11, 10)
        second = fetch_issue.pick_pool_indices(20, target, 11, 10)
        self.assertEqual(first, second)
        self.assertEqual(len(first), 10)
        self.assertEqual(len(set(first)), 10)
        self.assertTrue(all(0 <= index < 20 for index in first))

    def test_gold_validation_rejects_shifted_rows(self) -> None:
        metals = []
        for name, (lower, upper) in fetch_issue.GOLD_PRICE_BOUNDS.items():
            if name in {"伦敦金(现货黄金)", "纽约黄金(美国)"}:
                sell = 3600.0
            elif name == "白银价格":
                sell = 9.0
            elif name == "铂金价格":
                sell = 281.0
            elif name == "钯金价格":
                sell = 190.0
            else:
                sell = 774.0
            spread = max(0.1, sell * 0.01)
            metals.append(
                {
                    "name": name,
                    "sellPrice": str(sell),
                    "highPrice": str(round(sell + spread, 2)),
                    "lowPrice": str(round(sell - spread, 2)),
                }
            )
        gold = {"metals": metals}
        self.assertTrue(fetch_issue.validate_gold(gold))
        gold["metals"][0].update(
            {"sellPrice": "281.1", "highPrice": "191.7", "lowPrice": "194.9"}
        )
        self.assertFalse(fetch_issue.validate_gold(gold))

    def test_changya_does_not_repeat_previous_day(self) -> None:
        current_path = fetch_issue.LIGHT_POOL_FILE
        if not current_path.exists():
            self.skipTest("light pools are not present")
        current = json.loads(current_path.read_text(encoding="utf-8"))
        current_date = dt.date.fromisoformat(current["date"])
        previous_path = (
            fetch_issue.ARCHIVE_LIGHT_DIR
            / f"{(current_date - dt.timedelta(days=1)).isoformat()}.json"
        )
        if not previous_path.exists():
            self.skipTest("previous light pool is not present")
        previous = json.loads(previous_path.read_text(encoding="utf-8"))
        current_keys = {
            item.get("link") or item.get("audioUrl") or item.get("title")
            for item in current["pools"].get("changya", [])
        }
        previous_keys = {
            item.get("link") or item.get("audioUrl") or item.get("title")
            for item in previous["pools"].get("changya", [])
        }
        self.assertFalse(current_keys & previous_keys)

    def test_checked_in_light_pool_shape(self) -> None:
        if not fetch_issue.LIGHT_POOL_FILE.exists():
            self.skipTest("light.json is not present")
        pool = json.loads(fetch_issue.LIGHT_POOL_FILE.read_text(encoding="utf-8"))
        self.assertRegex(pool["date"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertTrue(pool["generatedAt"])
        categories = (
            "duanzi",
            "dad-joke",
            "answer",
            "luck",
            "kfc",
            "fabing",
            "changya",
            "color",
            "chemical",
        )
        for category in categories:
            self.assertIsInstance(pool["pools"].get(category), list)
        self.assertGreater(len(pool["pools"]["chemical"]), 0)
        self.assertGreater(len(pool["pools"]["color"]), 0)

    def test_channel_parse_error_is_isolated(self) -> None:
        target = dt.date(2026, 12, 27)
        fake_specs = (
            ("36kr", "36氪", (("hot", "36氪", "rss:36kr"),)),
        )
        with (
            mock.patch.object(fetch_issue, "CHANNEL_SPECS", fake_specs),
            mock.patch.object(
                fetch_issue,
                "fetch_finance_channel",
                side_effect=ET.ParseError("not well-formed"),
            ),
        ):
            channels, status = fetch_issue.fetch_channels(target)
        self.assertEqual(channels, {})
        self.assertEqual(status, "error")

    def test_light_pool_falls_back_when_sources_fail(self) -> None:
        target = dt.date(2026, 12, 27)
        previous = {
            "date": "2026-12-26",
            "pools": {
                "duanzi": [{"text": "上一期的段子", "source": "60s 段子"}],
            },
        }
        with (
            mock.patch.object(
                fetch_issue,
                "fetch_pool_list_with_fallback",
                side_effect=ValueError("upstream unavailable"),
            ),
            mock.patch.object(
                fetch_issue,
                "fetch_changya_pool",
                return_value=[],
            ),
        ):
            pool = fetch_issue.build_light_pool(target, previous)
        self.assertEqual(pool["pools"]["duanzi"], previous["pools"]["duanzi"])

    def test_channel_normalization(self) -> None:
        items = fetch_issue.normalize_channel_items(
            "zhihu",
            "hot",
            [
                {
                    "title": "测试话题",
                    "link": "https://www.zhihu.com/question/1",
                    "hot_value_desc": "123 万热度",
                    "detail": "测试详情",
                }
            ],
        )
        self.assertEqual(items[0]["title"], "测试话题")
        self.assertEqual(items[0]["url"], "https://www.zhihu.com/question/1")
        self.assertEqual(items[0]["meta"], "123 万热度")
        self.assertEqual(items[0]["subtitle"], "测试详情")

    def test_stock_index_entry_shape(self) -> None:
        entry = fetch_issue.stock_entry(
            "上证指数",
            "https://quote.eastmoney.com/zs000001.html",
            3624.256,
            4.523,
            0.124,
            "A股",
        )
        self.assertEqual(entry["price"], 3624.26)
        self.assertEqual(entry["change"], 4.52)
        self.assertEqual(entry["changePct"], 0.12)
        self.assertEqual(entry["market"], "A股")

    def test_new_hot_list_normalization(self) -> None:
        toutiao = fetch_issue.normalize_channel_items(
            "toutiao",
            "hot",
            [
                {
                    "title": "测试头条",
                    "hot_value": 123456,
                    "link": "https://www.toutiao.com/trending/1",
                }
            ],
        )
        self.assertEqual(toutiao[0]["title"], "测试头条")
        self.assertEqual(toutiao[0]["meta"], "热度 123456")
        self.assertEqual(toutiao[0]["url"], "https://www.toutiao.com/trending/1")

        baidu = fetch_issue.normalize_channel_items(
            "baidu-hot",
            "hot",
            [
                {
                    "title": "测试百度热搜",
                    "score_desc": "88.8w",
                    "desc": "百度热搜摘要",
                    "url": "https://www.baidu.com/s?wd=test",
                }
            ],
        )
        self.assertEqual(baidu[0]["meta"], "热度 88.8w")
        self.assertEqual(baidu[0]["subtitle"], "百度热搜摘要")

    def test_gold_normalization_and_table_parser(self) -> None:
        gold = fetch_issue.normalize_gold(
            {
                "date": "2026-12-21",
                "metals": [
                    {
                        "name": "今日金价",
                        "sell_price": "781.25",
                        "today_price": "784.25",
                        "unit": "元/克",
                    }
                ],
                "stores": [{"brand": "周大福", "product": "黄金", "price": "1111", "unit": "元/克"}],
                "banks": [{"bank": "工商银行", "product": "如意金条", "price": "805.77", "unit": "元/克"}],
                "recycle": [{"type": "黄金回收", "price": "771", "purity": "99.9%", "unit": "元/克"}],
            }
        )
        self.assertIsNotNone(gold)
        self.assertEqual(gold["metals"][0]["sellPrice"], "781.25")
        self.assertEqual(gold["stores"][0]["brand"], "周大福")
        html_text = '<h2 class="body-txt">各大金店今日金价</h2><div><table><tr><td>周大福</td><td>黄金价格</td><td>1111元/克</td><td>铂金价格</td><td>-</td></tr></table></div>'
        rows = fetch_issue.gold_html_table(html_text, "各大金店今日金价")
        self.assertEqual(rows[0][0], "周大福")
        self.assertEqual(rows[0][2], "1111元/克")

        fetch_issue.apply_gold_changes(
            gold,
            {
                "国际金价": {"change": "-10", "changePct": "-1.0%"},
                "国内金价": {"change": "-2", "changePct": "-0.2%"},
            },
            7,
        )
        self.assertLess(gold["metals"][0]["change"], 0)
        self.assertEqual(gold["metals"][0]["changePct"], -1.0)

    def test_silver_from_gold_quotes(self) -> None:
        silver = fetch_issue.silver_from_quotes(
            {
                "国内银价": {
                    "latest": "10.03",
                    "change": "-0.26",
                    "changePct": "-2.53%",
                    "date": "2026-12-21",
                },
                "国际银价": {
                    "latest": "41.98",
                    "change": "-0.9",
                    "changePct": "-2.1%",
                    "date": "2026-12-21",
                },
            }
        )
        self.assertIsNotNone(silver)
        self.assertEqual(silver["items"][0]["name"], "国内银价")
        self.assertEqual(silver["items"][0]["price"], "10.03")
        self.assertEqual(silver["items"][0]["change"], -0.26)

    def test_oil_history_parser(self) -> None:
        html_text = """
        <div class="flex flex-row items-center px-4 py-2.5">
          <div class="w-[140px] shrink-0">2026-12-11</div>
          <span class="w-10 text-right tabular-nums">7.45</span>
          <span class="w-10 text-right tabular-nums">7.90</span>
          <span class="w-10 text-right tabular-nums">8.35</span>
          <span class="w-10 text-right tabular-nums">9.54</span>
          <span class="w-10 text-right tabular-nums">7.58</span>
          <span class="w-10 text-right tabular-nums">8.03</span>
          <span class="w-10 text-right tabular-nums">8.41</span>
          <span class="w-10 text-right tabular-nums">8.71</span>
        </div>
        """
        rows = fetch_issue.parse_oil_history(html_text)
        self.assertEqual(rows[0][0], dt.date(2026, 12, 11))
        self.assertEqual(rows[0][1][1], 7.90)
        self.assertEqual(fetch_issue.normalize_fuel_name("92#汽油"), "92汽油")

    def test_checked_in_latest_issue_shape(self) -> None:
        if not fetch_issue.LATEST_FILE.exists():
            self.skipTest("latest.json is not present")
        issue = json.loads(fetch_issue.LATEST_FILE.read_text(encoding="utf-8"))
        self.assertRegex(issue["date"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertGreaterEqual(len(issue["digest"]), 10)
        self.assertTrue(issue["weekday"].startswith("星期"))
        self.assertTrue(issue["joke"]["text"])
        self.assertTrue(issue["image"].startswith("https://"))
        self.assertTrue(issue.get("tip"))
        self.assertGreater(len(issue.get("oil", {}).get("items", [])), 0)
        self.assertGreater(len(issue.get("silver", {}).get("items", [])), 0)
        self.assertGreater(len(issue.get("copper", {}).get("items", [])), 0)
        self.assertGreater(len(issue.get("exchange", {}).get("items", [])), 0)
        self.assertEqual(len(issue["sources"]), 15)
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
