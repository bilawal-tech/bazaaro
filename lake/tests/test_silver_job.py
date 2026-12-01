"""Silver rules ke tests. pyspark + Java chahiye; na hon to ye file skip ho jati hai."""
import json
import os
import sys
from datetime import datetime, timezone

import pytest

pytest.importorskip("pyspark")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "silver"))

from silver_job import build_session, parse_and_check, split  # noqa: E402

NOW = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
SCHEMA = "topic string, partition int, offset long, kafka_timestamp timestamp, value string"


@pytest.fixture(scope="module")
def spark():
    s = build_session("silver-test")
    yield s
    s.stop()


def event(eid, etype="order.created", user="u1", at="2026-11-30T10:00:00.000Z", **changes):
    data = {"order_id": "o1", "status": "processing", "payment_method": "COD", "payment_status": "Pending",
            "items_price": 1500, "shipping_price": 0, "total_price": 1500, "city": "Lahore", "items": []}
    data.update(changes)
    return {"event_id": f"00000000-0000-4000-8000-{eid:012d}", "event_type": etype, "schema_version": 1,
            "occurred_at": at, "source": "simulator", "user_id": user, "data": data}


def run(spark, values):
    rows = [("bazaaro.orders", 0, i, NOW, v if isinstance(v, str) else json.dumps(v)) for i, v in enumerate(values)]
    silver, quarantine = split(parse_and_check(spark.createDataFrame(rows, SCHEMA)))
    return silver.collect(), quarantine.collect()


def test_each_problem_gets_its_reason(spark):
    missing = event(2)
    del missing["data"]["total_price"]
    bad = [
        json.dumps(event(1))[:-10],
        missing,
        event(3, total_price="1,500"),
        event(4, items_price=-5),
        event(5, at="2027-03-01T00:00:00.000Z"),
        event(6, user=None),
        event(7, at="kal"),
        event(8, etype="kuch.aur"),
    ]
    silver, quarantine = run(spark, bad)
    assert silver == []
    reasons = {r["offset"]: r["reason"] for r in quarantine}
    assert reasons == {0: "bad_json", 1: "missing_field", 2: "bad_type", 3: "negative_value",
                       4: "future_time", 5: "null_user", 6: "invalid_envelope", 7: "invalid_envelope"}
    # toote JSON ki event_id bhi mehfooz, aur asli text jaisa tha waisa
    broken = next(r for r in quarantine if r["offset"] == 0)
    assert broken["event_id"].endswith("000000000001") and broken["value"] == bad[0]


def test_legit_nulls_and_negatives_stay_clean(spark):
    stock = event(1, etype="stock.changed", user=None)
    stock["data"] = {"product_id": "p", "color": "Red", "size": None, "quantity": 2, "delta": -2,
                     "reason": "order_reserved"}
    click = event(2, etype="page_view", user=None)
    click["data"] = dict.fromkeys(["session_id", "path", "product_id", "query", "target", "referrer", "user_agent"])
    cleared = event(3, etype="cart.cleared")
    cleared["data"] = {}
    silver, quarantine = run(spark, [stock, click, cleared])
    assert quarantine == [] and len(silver) == 3


def test_delivery_fields_depend_on_status(spark):
    def delivery(eid, **data):
        e = event(eid, etype="delivery.status_changed")
        e["data"] = {"order_id": "o", "rider_id": "R001", "city": "Multan", "distance_km": 3.5, **data}
        return e

    silver, quarantine = run(spark, [delivery(1, status="picked_up"),
                                     delivery(2, status="delivered", promised_minutes=30, is_raining=False,
                                              actual_minutes=25)])  # delay_minutes gayab
    assert len(silver) == 1
    assert [r["reason"] for r in quarantine] == ["missing_field"]


def test_duplicates_city_and_event_date(spark):
    e = event(1, city="  kARACHI ", at="2026-11-29T23:59:59.000Z")
    silver, quarantine = run(spark, [e, e])
    assert quarantine == [] and len(silver) == 1
    row = silver[0]
    assert row["city"] == "Karachi" and str(row["event_date"]) == "2026-11-29" and row["kafka_offset"] == 0
    assert json.loads(row["data"])["city"] == "  kARACHI "  # asli data nahi badla
