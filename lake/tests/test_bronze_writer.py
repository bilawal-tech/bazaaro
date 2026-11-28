import io
import json
import socket
import subprocess
import sys
import time
from pathlib import Path

import boto3
import pyarrow.parquet as pq
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bronze_writer as bw  # noqa: E402

BUCKET = "test-lake"


@pytest.fixture(scope="module")
def s3():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    proc = subprocess.Popen([sys.executable, "-m", "moto.server", "-p", str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    client = bw.make_s3(f"http://127.0.0.1:{port}", "x", "x")
    for _ in range(50):
        try:
            client.list_buckets(); break
        except Exception:
            time.sleep(0.2)
    yield client
    proc.terminate()


def keys(s3, prefix=""):
    return sorted(o["Key"] for o in s3.list_objects_v2(Bucket=BUCKET, Prefix=prefix).get("Contents", []))


def read(s3, key):
    return pq.read_table(io.BytesIO(s3.get_object(Bucket=BUCKET, Key=key)["Body"].read())).to_pylist()


def test_bucket_is_created_once(s3):
    bw.ensure_bucket(s3, BUCKET, attempts=3, delay=0.1)
    bw.ensure_bucket(s3, BUCKET, attempts=3, delay=0.1)  # dobara bhi theek
    assert BUCKET in [b["Name"] for b in s3.list_buckets()["Buckets"]]


def test_partitioning_and_raw_values(s3):
    w = bw.BronzeWriter(s3, BUCKET, "bronze")
    ts = int(time.mktime((2026, 11, 28, 10, 5, 0, 0, 0, 0)) * 1000)
    good = json.dumps({"event_type": "order.created"}).encode()
    broken = good[:-7]  # toota hua JSON
    w.add("bazaaro.orders", 0, 5, ts, b"o1", good)
    w.add("bazaaro.orders", 0, 6, ts, b"o2", broken)
    w.add("bazaaro.orders", 0, 7, ts, None, None)           # khali value aur key
    w.add("bazaaro.clicks", 2, 100, ts, b"s1", b"\xff\xfe bad utf8")
    assert w.due(3, 999) and not w.due(10, 999)
    commits = w.flush()
    assert commits == {("bazaaro.orders", 0): 8, ("bazaaro.clicks", 2): 101}
    assert w.rows == 0 and not w.due(1, 0)

    orders = [k for k in keys(s3, "bronze/topic=bazaaro.orders")]
    assert len(orders) == 1
    assert orders[0].startswith("bronze/topic=bazaaro.orders/ingest_date=2026-11-")
    assert orders[0].endswith("p0-5-7.parquet")
    rows = read(s3, orders[0])
    assert [r["offset"] for r in rows] == [5, 6, 7]
    assert rows[0]["value"] == good.decode()
    assert rows[1]["value"] == broken.decode()              # raw, theek nahi kiya
    assert rows[2]["value"] is None and rows[2]["key"] is None
    clicks = read(s3, keys(s3, "bronze/topic=bazaaro.clicks")[0])
    assert "bad utf8" in clicks[0]["value"]


def test_hours_split_into_separate_files(s3):
    w = bw.BronzeWriter(s3, BUCKET, "split")
    h10 = int(time.mktime((2026, 11, 28, 10, 5, 0, 0, 0, 0)) * 1000)
    w.add("t", 0, 1, h10, b"k", b"a")
    w.add("t", 0, 2, h10 + 3 * 3600 * 1000, b"k", b"b")
    w.flush()
    ks = keys(s3, "split/")
    assert len(ks) == 2 and len({k.split("/")[3] for k in ks}) == 2  # alag hour= folders


def test_same_batch_rewritten_is_idempotent(s3):
    for _ in range(2):  # wahi offsets dobara (crash ke baad replay)
        w = bw.BronzeWriter(s3, BUCKET, "idem")
        w.add("t", 1, 10, 1_700_000_000_000, b"k", b"a")
        w.add("t", 1, 11, 1_700_000_000_000, b"k", b"b")
        w.flush()
    assert len(keys(s3, "idem/")) == 1


def test_missing_timestamp_uses_now(s3):
    w = bw.BronzeWriter(s3, BUCKET, "nots")
    w.add("t", 0, 1, None, b"k", b"a")
    w.flush()
    rows = read(s3, keys(s3, "nots/")[0])
    assert rows[0]["kafka_timestamp"].year >= 2026


def test_ensure_bucket_retries_until_store_is_ready():
    from botocore.exceptions import ClientError
    calls = {"n": 0}

    class Flaky:
        def head_bucket(self, Bucket):
            calls["n"] += 1
            if calls["n"] < 3:
                raise ClientError({"Error": {"Code": "503"}}, "HeadBucket")  # abhi ready nahi
            raise ClientError({"Error": {"Code": "404"}}, "HeadBucket")      # ready, bucket nahi

        def create_bucket(self, Bucket):
            calls["created"] = Bucket

    bw.ensure_bucket(Flaky(), "b", attempts=5, delay=0)
    assert calls["n"] == 3 and calls["created"] == "b"


def test_ensure_bucket_fails_fast_on_bad_keys():
    from botocore.exceptions import ClientError

    class Denied:
        def head_bucket(self, Bucket):
            raise ClientError({"Error": {"Code": "InvalidAccessKeyId"}}, "HeadBucket")

    with pytest.raises(RuntimeError, match="keys galat"):
        bw.ensure_bucket(Denied(), "b", attempts=5, delay=0)
