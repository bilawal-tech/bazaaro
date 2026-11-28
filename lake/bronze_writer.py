#!/usr/bin/env python3
"""Bronze writer: Kafka topics -> raw Parquet files in S3 (SeaweedFS locally, real S3 in the cloud).

Bronze ka usool: data jaisa aaya waisa hi rakho. Koi parsing, cleaning ya filtering nahi.
Toota hua JSON, duplicate, galat type, sab raw text mein mehfooz. Safai Silver layer mein hoti hai.

Layout:
  s3://<bucket>/bronze/topic=<topic>/ingest_date=YYYY-MM-DD/hour=HH/p<partition>-<min_offset>-<max_offset>.parquet

Partition ingestion time (Kafka timestamp) par hai, event time par nahi: event ka occurred_at ghalat ya future ka
ho sakta hai (ganda data), aur bronze ko kabhi parse nahi karte.

Delivery: at-least-once. Files likhne ke BAAD offsets commit hote hain. Crash ke baad kuch rows dobara likhi ja
sakti hain; (topic, partition, offset) unique key hai, Silver mein is par dedupe hota hai.
"""
import io
import logging
import os
import signal
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone

import boto3
import pyarrow as pa
import pyarrow.parquet as pq
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError, EndpointConnectionError

log = logging.getLogger("bronze")

SCHEMA = pa.schema([
    ("topic", pa.string()),
    ("partition", pa.int32()),
    ("offset", pa.int64()),
    ("kafka_timestamp", pa.timestamp("ms", tz="UTC")),
    ("key", pa.string()),
    ("value", pa.string()),  # message ka raw text, bilkul jaisa aaya (toota hua JSON bhi)
    ("ingested_at", pa.timestamp("ms", tz="UTC")),
])


def make_s3(endpoint=None, key=None, secret=None, region="us-east-1"):
    return boto3.client(
        "s3",
        endpoint_url=endpoint or None,
        aws_access_key_id=key or None,
        aws_secret_access_key=secret or None,
        region_name=region,
        config=Config(s3={"addressing_style": "path"}, retries={"max_attempts": 5, "mode": "standard"}),
    )


def ensure_bucket(s3, bucket, attempts=40, delay=2.0):
    """S3 store der se uthta hai (MinIO/SeaweedFS): bucket ban jane tak dobara koshish."""
    last = None
    for i in range(attempts):
        try:
            try:
                s3.head_bucket(Bucket=bucket)
                return
            except ClientError as e:
                code = str(e.response.get("Error", {}).get("Code", ""))
                if code not in ("404", "NoSuchBucket", "NotFound"):
                    raise
            try:
                s3.create_bucket(Bucket=bucket)
                log.info("bucket %s bana diya", bucket)
            except ClientError as ce:
                if ce.response.get("Error", {}).get("Code") not in ("BucketAlreadyOwnedByYou", "BucketAlreadyExists"):
                    raise
            return
        except (EndpointConnectionError, ConnectionError, ClientError, BotoCoreError) as e:
            code = e.response.get("Error", {}).get("Code") if isinstance(e, ClientError) else None
            if code in ("403", "AccessDenied", "InvalidAccessKeyId", "SignatureDoesNotMatch"):
                raise RuntimeError(f"S3 keys galat hain ({code})") from e
            last = e
            log.info("S3 abhi ready nahi (%d/%d): %s", i + 1, attempts, type(e).__name__)
            time.sleep(delay)
    raise RuntimeError(f"S3 tak pahunch nahi paya: {last}")


def _decode(b):
    if b is None:
        return None
    return b.decode("utf-8", errors="replace") if isinstance(b, (bytes, bytearray)) else str(b)


class BronzeWriter:
    def __init__(self, s3, bucket, prefix="bronze"):
        self.s3, self.bucket, self.prefix = s3, bucket, prefix
        self.groups = defaultdict(list)  # (topic, partition, date, hour) -> rows
        self.rows = 0
        self.last_flush = time.time()

    def add(self, topic, partition, offset, ts_ms, key, value):
        now = datetime.now(timezone.utc)
        ts = datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc) if ts_ms and ts_ms > 0 else now
        row = {"topic": topic, "partition": partition, "offset": offset, "kafka_timestamp": ts,
               "key": _decode(key), "value": _decode(value), "ingested_at": now}
        self.groups[(topic, partition, ts.strftime("%Y-%m-%d"), ts.strftime("%H"))].append(row)
        self.rows += 1

    def due(self, max_rows, max_seconds):
        if self.rows == 0:
            return False
        return self.rows >= max_rows or time.time() - self.last_flush >= max_seconds

    def flush(self):
        """Saare buffered rows Parquet mein likho. Return: {(topic, partition): next_offset_to_commit}."""
        commits = {}
        for (topic, part, date, hour), rows in list(self.groups.items()):
            rows.sort(key=lambda r: r["offset"])
            lo, hi = rows[0]["offset"], rows[-1]["offset"]
            table = pa.Table.from_pylist(rows, schema=SCHEMA)
            buf = io.BytesIO()
            pq.write_table(table, buf, compression="snappy")
            key = f"{self.prefix}/topic={topic}/ingest_date={date}/hour={hour}/p{part}-{lo}-{hi}.parquet"
            self.s3.put_object(Bucket=self.bucket, Key=key, Body=buf.getvalue())
            commits[(topic, part)] = max(commits.get((topic, part), -1), hi + 1)
            log.info("wrote %s (%d rows)", key, len(rows))
        self.groups.clear()
        self.rows = 0
        self.last_flush = time.time()
        return commits


def run():
    from confluent_kafka import Consumer, KafkaException, TopicPartition

    env = os.environ.get
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    bucket = env("S3_BUCKET", "bazaaro-lake")
    flush_rows, flush_secs = int(env("FLUSH_ROWS", "50000")), float(env("FLUSH_SECONDS", "30"))
    s3 = make_s3(env("S3_ENDPOINT"), env("AWS_ACCESS_KEY_ID"), env("AWS_SECRET_ACCESS_KEY"), env("AWS_REGION", "us-east-1"))
    ensure_bucket(s3, bucket)
    writer = BronzeWriter(s3, bucket, env("BRONZE_PREFIX", "bronze"))

    consumer = Consumer({
        "bootstrap.servers": env("KAFKA_BROKERS", "kafka:9092"),
        "group.id": env("CONSUMER_GROUP", "bronze-writer"),
        "enable.auto.commit": False,
        "auto.offset.reset": "earliest",
        "metadata.max.age.ms": 30000,  # naye topics jaldi mil jayein
    })

    def commit(commits):
        if commits:
            consumer.commit(offsets=[TopicPartition(t, p, o) for (t, p), o in commits.items()], asynchronous=False)

    def flush_and_commit():
        commit(writer.flush())

    consumer.subscribe([env("TOPIC_PATTERN", r"^bazaaro\..*")], on_revoke=lambda c, ps: flush_and_commit())

    stop = {"now": False}
    signal.signal(signal.SIGTERM, lambda *_: stop.update(now=True))
    signal.signal(signal.SIGINT, lambda *_: stop.update(now=True))
    log.info("Bronze writer chal gaya: bucket=%s flush=%d rows ya %ss", bucket, flush_rows, flush_secs)

    total = 0
    try:
        while not stop["now"]:
            msg = consumer.poll(1.0)
            if msg is not None:
                if msg.error():
                    if msg.error().fatal():
                        raise KafkaException(msg.error())
                    log.warning("kafka: %s", msg.error())
                else:
                    ts_type, ts = msg.timestamp()
                    writer.add(msg.topic(), msg.partition(), msg.offset(), ts if ts_type else None, msg.key(), msg.value())
                    total += 1
            if writer.due(flush_rows, flush_secs):
                flush_and_commit()
                log.info("kul %d messages", total)
    finally:
        log.info("band ho raha hoon, aakhri flush")
        try:
            flush_and_commit()
        finally:
            consumer.close()


if __name__ == "__main__":
    try:
        run()
    except Exception:
        log.exception("bronze writer fail")
        sys.exit(1)
