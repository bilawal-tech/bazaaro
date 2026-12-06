"""Gold rules ke tests (pyspark + Java chahiye; na hon to skip). Postgres ki zaroorat nahi."""
import os
import sys
from datetime import datetime, timezone

import pytest

pytest.importorskip("pyspark")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "gold"))

from gold_job import build_session, build_tables, run_checks  # noqa: E402

SCHEMA = "event_id string, event_type string, user_id string, occurred_at timestamp, city string, data string, kafka_offset long"


@pytest.fixture(scope="module")
def spark():
    s = build_session("gold-test")
    yield s
    s.stop()


def at(day, hour=10, minute=0):
    return datetime(2026, 11, day, hour, minute, tzinfo=timezone.utc)


def ev(n, etype, user, when, data, city=None):
    import json
    return (f"e{n}", etype, user, when, city, json.dumps(data), n)


def build(spark, events):
    tables, info = build_tables(spark.createDataFrame(events, SCHEMA))
    return {k: [r.asDict() for r in v.collect()] for k, v in tables.items()}, tables, info


def sample():
    created = lambda n, o, u, when, total, items, city="Lahore": ev(
        n, "order.created", u, when, {"order_id": o, "status": "processing", "payment_method": "COD", "total_price": total,
                                      "items": [{"product_id": p, "name": f"P{p}", "quantity": q, "price": pr} for p, q, pr in items]}, city)
    changed = lambda n, o, u, when, status, total, city="Lahore": ev(
        n, "order.status_changed", u, when, {"order_id": o, "status": status, "total_price": total, "items": []}, city)
    return [
        # o1: delivered, 2 x P1 (500) + 1 x P2 (300). 21:00 UTC = agle din 02:00 Pakistan mein, to din 11-30 nahi 11-29 ya 12-01
        created(1, "o1", "u1", at(29, 21), 1300.0, [("1", 2, 500.0), ("2", 1, 300.0)]),
        changed(2, "o1", "u1", at(30, 5), "shipped", 1300.0),
        changed(3, "o1", "u1", at(30, 6), "Delivered", 1300.0),
        # o2: cancelled
        created(4, "o2", "u2", at(30, 8), 600.0, [("1", 1, 600.0)]),
        changed(5, "o2", "u2", at(30, 9), "cancelled", 600.0),
        # o3: abhi processing
        created(6, "o3", "u3", at(30, 10), 800.0, [("2", 2, 400.0)], "Karachi"),
        # status wala order jis ka order.created nahi aaya
        changed(7, "o9", "u9", at(30, 11), "delivered", 100.0),
        # carts: u1 order diya, u2 cancel hua (order diya), u4 aur u5 ne nahi diya
        ev(8, "cart.item_added", "u1", at(29, 20), {"quantity": 2, "unit_price": 500.0}),
        ev(9, "cart.item_added", "u4", at(30, 8), {"quantity": 1, "unit_price": 500.0}),
        ev(10, "cart.item_added", "u5", at(30, 9), {"quantity": 3, "unit_price": 700.0}),
        ev(11, "cart.item_added", "u5", at(30, 9, 5), {"quantity": 1, "unit_price": 100.0}),
        # delivery
        ev(12, "delivery.status_changed", "u1", at(30, 4), {"order_id": "o1", "status": "assigned", "city": "Lahore", "rider_id": "R1",
                                                           "distance_km": 5.0, "promised_minutes": 40, "is_raining": True}, "Lahore"),
        ev(13, "delivery.status_changed", "u1", at(30, 6), {"order_id": "o1", "status": "delivered", "city": "Lahore", "rider_id": "R1",
                                                           "distance_km": 5.0, "promised_minutes": 40, "actual_minutes": 55,
                                                           "delay_minutes": 15, "is_raining": True}, "Lahore"),
    ]


def test_orders_sales_and_pakistan_day(spark):
    rows, _, _ = build(spark, sample())
    sales = {(r["day"].isoformat(), r["city"]): r for r in rows["daily_sales"]}
    lahore = sales[("2026-11-30", "Lahore")]
    # o1 (21:00 UTC = 02:00 PKT, 30 Nov) aur o2 (08:00 UTC = 13:00 PKT)
    assert (lahore["orders"], lahore["delivered_orders"], lahore["cancelled_orders"], lahore["open_orders"]) == (2, 1, 1, 0)
    assert float(lahore["gross_value"]) == 1900.0 and float(lahore["revenue"]) == 1300.0
    assert sales[("2026-11-30", "Karachi")]["open_orders"] == 1
    assert sum(r["orders"] for r in rows["daily_sales"]) == 3  # o9 (created nahi) shamil nahi


def test_top_products_skip_cancelled(spark):
    rows, _, _ = build(spark, sample())
    p = {r["product_id"]: r for r in rows["top_products"]}
    assert p["1"]["units"] == 2 and float(p["1"]["revenue"]) == 1000.0  # o2 cancel hai, gina nahi
    assert p["2"]["units"] == 3 and p["2"]["orders"] == 2


def test_cart_abandonment(spark):
    rows, _, _ = build(spark, sample())
    by_day = {r["day"].isoformat(): r for r in rows["cart_abandonment"]}
    d = by_day["2026-11-30"]  # u1 (02:00 PKT se pehle ka cart bhi usi din: 20:00 UTC = 01:00 PKT), u4, u5
    assert d["cart_users"] == 3 and d["ordered_users"] == 1 and d["abandoned_users"] == 2
    assert float(d["abandonment_rate"]) == 0.6667
    # u5 ka cart 3*700+100 = 2200 (free), u4 500 (paid), u1 1000 (paid: 1000 se upar hona chahiye)
    assert d["free_shipping_carts"] == 1 and d["paid_shipping_carts"] == 2
    assert d["free_shipping_abandoned"] == 1 and d["paid_shipping_abandoned"] == 1


def test_delivery_delay_uses_dispatch_hour(spark):
    rows, _, _ = build(spark, sample())
    [d] = rows["delivery_delay"]
    assert d["order_id"] == "o1" and d["status"] == "delivered" and d["delay_minutes"] == 15 and d["is_delayed"] is True
    assert d["day"].isoformat() == "2026-11-30" and d["hour"] == 9  # assigned 04:00 UTC = 09:00 PKT


def test_checks_pass_on_clean_sample_and_fail_when_broken(spark):
    _, tables, info = build(spark, sample())
    results = run_checks(tables, info)
    assert all(ok for _, ok, _ in results), [r for r in results if not r[1]]
    # toota hua gold: ek order ki items ki quantity kharab
    events = sample()
    events[0] = (events[0][0], events[0][1], events[0][2], events[0][3], events[0][4],
                 events[0][5].replace('"quantity": 2', '"quantity": "do"'), events[0][6])
    _, tables, info = build(spark, events)
    failed = [name for name, ok, _ in run_checks(tables, info) if not ok]
    assert any("top_products" in name for name in failed)
