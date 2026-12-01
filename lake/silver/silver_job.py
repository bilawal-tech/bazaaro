"""Silver job: Bronze (raw Parquet) -> saaf events + quarantine.

Chalana (docs/LAKE.md):  docker compose --profile silver run --rm silver

Har bronze row ka sirf ek anjaam hota hai:
  1. offset duplicate : writer ne same Kafka message do baar likha (at-least-once) -> hata do
  2. quarantine       : kharab message -> asli text aur wajah ke saath alag rakho
  3. event duplicate  : same event_id do baar aaya -> sirf pehli copy rakho
  4. silver           : saaf event, occurred_at ki date (UTC) par partition
Aakhir mein in chaaron ka jor bronze ke barabar hona zaroori hai, warna job kuch likhe bagair fail hoti hai.

Har run poora silver dobara banata hai (overwrite), is liye dobara chalane se data double nahi hota.
"""
import argparse
import os

from pyspark import StorageLevel
from pyspark.sql import SparkSession, Window
from pyspark.sql import functions as F

CLICK = ["session_id", "path", "product_id", "query", "target", "referrer", "user_agent"]
ORDER = ["order_id", "status", "payment_method", "payment_status", "items_price",
         "shipping_price", "total_price", "city", "items"]
DELIVERY = ["order_id", "rider_id", "city", "distance_km", "status"]

# Har event_type ke lazmi data fields (key maujood ho; value kuch fields mein null ho sakti hai).
# Website (server/) aur simulator dono ye fields bhejte hain.
REQUIRED = {
    "page_view": CLICK, "product_view": CLICK, "search": CLICK, "click": CLICK,
    "cart.item_added": ["product_id", "color", "size", "quantity", "unit_price", "cart_quantity"],
    "cart.item_removed": ["item_id"],
    "cart.cleared": [],
    "order.created": ORDER,
    "order.status_changed": ORDER + ["previous_status", "changed_by"],
    "payment.succeeded": ["order_id", "amount", "method"],
    "payment.failed": ["order_id", "amount", "method"],
    "payment.refunded": ["order_id", "amount", "reason"],
    "stock.changed": ["product_id", "color", "size", "quantity", "delta", "reason"],
    "rider.location": ["rider_id", "order_id", "lat", "lon", "speed_kmh"],
    "delivery.status_changed": DELIVERY,
}
# delivery.status_changed mein status ke hisaab se extra fields
FINISHED = ["promised_minutes", "actual_minutes", "delay_minutes", "is_raining"]
DELIVERY_EXTRA = {"assigned": ["promised_minutes", "is_raining"], "delivered": FINISHED, "failed": FINISHED}

NON_NEGATIVE = ["total_price", "items_price", "shipping_price", "amount", "unit_price", "quantity", "cart_quantity"]
# delta (stock kam hona) aur delay_minutes (waqt se pehle pohanchna) negative ho sakte hain
NUMERIC = NON_NEGATIVE + ["delta", "lat", "lon", "speed_kmh", "distance_km",
                          "promised_minutes", "actual_minutes", "delay_minutes"]

# In events mein login user lazmi hai. Clicks (bina login), stock aur rider location mein null theek hai.
USER_REQUIRED = [t for t in REQUIRED if t.startswith(("cart.", "order.", "payment."))] + ["delivery.status_changed"]

FUTURE_TOLERANCE_MINUTES = 5
EVENT_ID_RE = r'"event_id":\s*"([0-9a-fA-F-]{36})"'


def _strings(values):
    return F.array(*[F.lit(v) for v in values]).cast("array<string>")


def parse_and_check(bronze):
    """Bronze rows -> parsed columns + `reasons` (khali array = saaf)."""
    df = bronze.withColumn("v", F.try_parse_json("value"))

    def field(path, kind="string"):
        return F.try_variant_get("v", path, kind)

    df = df.select(
        "topic", "partition", "offset", "kafka_timestamp", "value", "v",
        # toote JSON mein bhi event_id shuru mein bacha ho sakta hai: sirf quarantine mein dhoondne ke liye
        F.coalesce(field("$.event_id"),
                   F.nullif(F.regexp_extract("value", EVENT_ID_RE, 1), F.lit(""))).alias("event_id"),
        field("$.event_id").alias("parsed_event_id"),
        field("$.event_type").alias("event_type"),
        field("$.schema_version", "int").alias("schema_version"),
        F.try_to_timestamp(field("$.occurred_at")).alias("occurred_at"),
        field("$.source").alias("source"),
        field("$.user_id").alias("user_id"),
        field("$.data", "variant").alias("data_v"),
        field("$.data", "map<string,variant>").alias("m"),
        field("$.data.city").alias("raw_city"),
        field("$.data.status").alias("status"),
    )

    required = F.lit(None).cast("array<string>")
    for event_type, keys in REQUIRED.items():
        required = F.when(F.col("event_type") == event_type, _strings(keys)).otherwise(required)
    extra = _strings([])
    for status, keys in DELIVERY_EXTRA.items():
        extra = F.when((F.col("event_type") == "delivery.status_changed") & (F.col("status") == status),
                       _strings(keys)).otherwise(extra)

    def present(name):
        return F.array_contains(F.map_keys("m"), name)

    def value_of(name):
        return F.element_at("m", name)

    def not_number(name):
        return present(name) & ~F.schema_of_variant(value_of(name)).rlike("^(BIGINT|DOUBLE|FLOAT|DECIMAL)")

    def negative(name):
        return F.try_variant_get(value_of(name), "$", "double") < 0

    def any_of(conditions):
        result = F.lit(False)
        for c in conditions:
            result = result | F.coalesce(c, F.lit(False))
        return result

    bad_json = F.col("v").isNull()
    bad_envelope = (F.col("parsed_event_id").isNull() | F.col("occurred_at").isNull() | F.col("m").isNull()
                    | required.isNull() | ~F.coalesce(F.col("schema_version") == 1, F.lit(False)))
    checks = [
        ("invalid_envelope", bad_envelope),
        ("missing_field", F.size(F.array_except(F.concat(required, extra), F.map_keys("m"))) > 0),
        ("bad_type", any_of([not_number(n) for n in NUMERIC])),
        ("negative_value", any_of([negative(n) for n in NON_NEGATIVE])),
        # "abhi" ke bajaye Kafka ke waqt se muqabla: job kisi bhi din chale, nateeja same
        ("future_time", F.col("occurred_at") >
            F.col("kafka_timestamp") + F.expr(f"INTERVAL {FUTURE_TOLERANCE_MINUTES} MINUTES")),
        ("null_user", F.col("event_type").isin(USER_REQUIRED) & F.col("user_id").isNull()),
    ]
    flagged = F.array_compact(F.array(*[F.when(F.coalesce(c, F.lit(False)), F.lit(n)) for n, c in checks]))
    return df.withColumn("reasons", F.when(bad_json, _strings(["bad_json"])).otherwise(flagged))


def split(checked):
    """(silver, quarantine) DataFrames."""
    quarantine = checked.where(F.size("reasons") > 0).select(
        "topic", "partition", "offset", "kafka_timestamp", "event_id", "event_type",
        F.element_at("reasons", 1).alias("reason"), "reasons", "value")

    first = Window.partitionBy("event_id").orderBy("kafka_timestamp", "topic", "partition", "offset")
    silver = (checked.where(F.size("reasons") == 0)
              .withColumn("rn", F.row_number().over(first)).where("rn = 1")
              .select(
                  "event_id", "event_type", "schema_version", "occurred_at", "source", "user_id",
                  # city saaf: faltu spaces hata kar har lafz ka pehla harf bara. `data` asli hi rehta hai
                  F.initcap(F.regexp_replace(F.trim("raw_city"), r"\s+", " ")).alias("city"),
                  F.to_json("data_v").alias("data"),
                  "topic", F.col("partition").alias("kafka_partition"), F.col("offset").alias("kafka_offset"),
                  "kafka_timestamp", F.to_date("occurred_at").alias("event_date")))
    return silver, quarantine


def run(spark, bronze_path, silver_path, quarantine_path):
    raw = spark.read.parquet(bronze_path).select(
        "topic", "partition", "offset", "kafka_timestamp", "value").persist(StorageLevel.DISK_ONLY)
    total = raw.count()
    unique = raw.dropDuplicates(["topic", "partition", "offset"])
    checked = parse_and_check(unique).drop("v").persist(StorageLevel.DISK_ONLY)
    unique_rows = checked.count()
    silver, quarantine = split(checked)
    silver = silver.persist(StorageLevel.DISK_ONLY)

    silver_rows, bad_rows = silver.count(), quarantine.count()
    stats = {
        "bronze_rows": total,
        "offset_duplicates": total - unique_rows,
        "quarantined": bad_rows,
        "event_duplicates": unique_rows - bad_rows - silver_rows,
        "silver_rows": silver_rows,
    }
    # reconciliation: har row ka hisab, aur silver mein event_id unique
    distinct_ids = silver.select("event_id").distinct().count()
    if distinct_ids != silver_rows or stats["event_duplicates"] < 0:
        raise RuntimeError(f"Reconciliation fail: {stats}, distinct event_id={distinct_ids}")

    (silver.repartition("topic", "event_date").write.mode("overwrite")
     .partitionBy("topic", "event_date").parquet(silver_path))
    quarantine.repartition("topic").write.mode("overwrite").partitionBy("topic").parquet(quarantine_path)

    # likhne ke baad dobara parh kar ginti
    written = spark.read.parquet(silver_path).count()
    written_bad = spark.read.parquet(quarantine_path).count()
    if (written, written_bad) != (silver_rows, bad_rows):
        raise RuntimeError(f"Likhi hui ginti alag: silver {written}/{silver_rows}, quarantine {written_bad}/{bad_rows}")

    print("=== SILVER REPORT ===")
    for name, count in stats.items():
        print(f"{name:20s} {count:>12,}")
    print("Quarantine (pehli wajah ke hisaab se):")
    for r in spark.read.parquet(quarantine_path).groupBy("reason").count().orderBy("reason").collect():
        print(f"  {r['reason']:18s} {r['count']:>10,}")
    print("RECONCILIATION OK")
    return stats


def build_session(app):
    spark = (SparkSession.builder.appName(app)
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.sql.shuffle.partitions", "64")
             .getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")
    return spark


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default=f"s3a://{os.environ.get('S3_BUCKET', 'bazaaro-lake-v2')}",
                    help="lake ka root (s3a://bucket ya local folder)")
    a = ap.parse_args()
    run(build_session("silver"), f"{a.base}/bronze/", f"{a.base}/silver/events/", f"{a.base}/silver/quarantine/")


if __name__ == "__main__":
    main()
