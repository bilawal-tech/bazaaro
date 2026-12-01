"""Silver ko simulator ki answer key (truth log) se jaancho.

Chalana:  docker compose --profile silver run --rm silver /work/silver/score.py --truth /truth/truth_v2.jsonl

Natije:
  caught     sahi wajah se quarantine / duplicate hata / city theek
  no_effect  simulator ne "kharab" likha magar message mein badalne wali field thi hi nahi
  allowed    null_user aise event mein jahan null user rule ke mutabiq theek hai
  MISSED     kharab tha aur silver mein chala gaya (ya ghalat wajah / gayab)
"""
import argparse
import os

from pyspark.sql import functions as F

from silver_job import build_session

EXPECTED = {"bad_json": "bad_json", "bad_type": "bad_type", "negative_qty": "negative_value",
            "future_time": "future_time", "missing_field": "missing_field", "null_user": "null_user"}


def score(spark, silver, quarantine, truth):
    s = silver.groupBy("event_id").agg(
        F.count("*").alias("copies"), F.first("data").alias("data"), F.first("city").alias("city"))
    q = quarantine.where("event_id IS NOT NULL").groupBy("event_id").agg(
        F.flatten(F.collect_list("reasons")).alias("reasons"))
    j = truth.join(s, "event_id", "left").join(q, "event_id", "left")

    def has(*keys):
        return F.coalesce(F.arrays_overlap(F.json_object_keys("data"), F.array(*[F.lit(k) for k in keys])),
                          F.lit(False))

    expected = F.create_map(*[F.lit(x) for kv in EXPECTED.items() for x in kv])
    clean_city = F.initcap(F.regexp_replace(F.trim(F.get_json_object("data", "$.city")), r"\s+", " "))
    kind, in_silver = F.col("kind"), F.col("copies") == 1
    result = (
        F.when(kind == "duplicate", F.when(in_silver & F.col("reasons").isNull(), "caught").otherwise("MISSED"))
        .when(F.array_contains("reasons", F.element_at(expected, kind)), "caught")
        .when(F.col("copies").isNull() | F.col("reasons").isNotNull(), "MISSED")
        .when(kind == "city_case", F.when(~has("city"), "no_effect")
              .when(F.col("city").eqNullSafe(clean_city), "caught").otherwise("MISSED"))
        .when((kind == "negative_qty") & ~has("quantity"), "no_effect")
        .when((kind == "bad_type") & ~has("total_price", "amount", "unit_price", "quantity"), "no_effect")
        .when((kind == "missing_field") & (F.size(F.json_object_keys("data")) == 0), "no_effect")
        .when(kind == "null_user", "allowed")
        .otherwise("MISSED"))
    table = j.withColumn("result", F.coalesce(result, F.lit("MISSED"))).groupBy("kind").pivot(
        "result", ["caught", "no_effect", "allowed", "MISSED"]).count().na.fill(0).orderBy("kind")
    # saaf message jo quarantine ho gaya
    false_positives = quarantine.join(truth.select("event_id"), "event_id", "left_anti").count()
    return table, false_positives


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default=f"s3a://{os.environ.get('S3_BUCKET', 'bazaaro-lake-v2')}")
    ap.add_argument("--truth", required=True, help="simulator ki truth log file")
    a = ap.parse_args()
    spark = build_session("silver-score")
    truth_path = a.truth if "://" in a.truth else f"file://{os.path.abspath(a.truth)}"
    table, false_positives = score(
        spark,
        spark.read.parquet(f"{a.base}/silver/events/"),
        spark.read.parquet(f"{a.base}/silver/quarantine/"),
        spark.read.json(truth_path).select("event_id", "kind"))
    print("=== ANSWER KEY SCORE ===")
    table.show(truncate=False)
    print(f"FALSE_POSITIVES={false_positives}")


if __name__ == "__main__":
    main()
