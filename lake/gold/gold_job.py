"""Gold job: Silver (saaf events) -> 4 business tables -> Postgres (schema `gold`).

Chalana:  docker compose --profile gold run --rm gold      (docs/GOLD.md)

Tareeqa (taake adhoora ya ghalat data kabhi gold tak na pahunche):
  1. Silver se tables banao (Spark)
  2. Checks chalao. Koi fail ho to yahin ruk jao, Postgres ko haath bhi nahi lagta
  3. Tables `gold_staging` mein likho, ginti wapas parh kar milao
  4. Ek transaction mein `gold` tables badlo (sab ya kuch nahi), staging saaf
Har run poore gold ko dobara banata hai, is liye dobara chalane se data double nahi hota.

Din Pakistan ke waqt (UTC+5) se bante hain, warna raat ke order agle din chale jate hain.
"""
import argparse
import os

from pyspark.sql import SparkSession, Window
from pyspark.sql import functions as F

TZ = "Asia/Karachi"
FREE_SHIPPING_ABOVE = 1000  # server ka rule: 1000 se upar delivery free

ITEMS_SCHEMA = "array<struct<product_id:string,name:string,quantity:long,price:double>>"

# Gold tables ka dhancha. Schema badalna ho to purani table drop karke job dobara chalao (CREATE IF NOT EXISTS badalta nahi).
DDL = [
    "CREATE SCHEMA IF NOT EXISTS gold",
    "CREATE SCHEMA IF NOT EXISTS gold_staging",
    """CREATE TABLE IF NOT EXISTS gold.daily_sales (
        day date NOT NULL, city text NOT NULL, payment_method text NOT NULL,
        orders bigint NOT NULL, delivered_orders bigint NOT NULL, cancelled_orders bigint NOT NULL,
        open_orders bigint NOT NULL, gross_value numeric(14,2) NOT NULL, revenue numeric(14,2) NOT NULL,
        avg_order_value numeric(12,2) NOT NULL,
        PRIMARY KEY (day, city, payment_method))""",
    """CREATE TABLE IF NOT EXISTS gold.top_products (
        day date NOT NULL, product_id text NOT NULL, product_name text,
        orders bigint NOT NULL, units bigint NOT NULL, revenue numeric(14,2) NOT NULL,
        PRIMARY KEY (day, product_id))""",
    """CREATE TABLE IF NOT EXISTS gold.cart_abandonment (
        day date PRIMARY KEY, cart_users bigint NOT NULL, ordered_users bigint NOT NULL,
        abandoned_users bigint NOT NULL, abandonment_rate numeric(7,4) NOT NULL,
        free_shipping_carts bigint NOT NULL, free_shipping_abandoned bigint NOT NULL, free_shipping_rate numeric(7,4),
        paid_shipping_carts bigint NOT NULL, paid_shipping_abandoned bigint NOT NULL, paid_shipping_rate numeric(7,4))""",
    """CREATE TABLE IF NOT EXISTS gold.delivery_delay (
        order_id text PRIMARY KEY, day date NOT NULL, hour integer NOT NULL, city text, rider_id text,
        status text NOT NULL, distance_km double precision, promised_minutes integer, actual_minutes integer,
        delay_minutes integer, is_delayed boolean, is_raining boolean)""",
]


def build_session(app):
    spark = (SparkSession.builder.appName(app)
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.sql.shuffle.partitions", "32")
             .getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")
    return spark


def pk_day(col):
    return F.to_date(F.from_utc_timestamp(col, TZ))


def rate(part, whole):
    return F.when(whole > 0, F.round(part / whole, 4))


def build_tables(events):
    """Silver events -> {table: DataFrame}, plus ek `info` dict (check ke liye)."""
    def j(name, kind="string"):
        return F.get_json_object("data", f"$.{name}").cast(kind)

    ev = events.select("event_id", "event_type", "user_id", "occurred_at", "city", "data", "kafka_offset").cache()

    # ── orders: ek row har order_id ki. Base order.created, aakhri status order.status_changed se ──
    first = Window.partitionBy("order_id").orderBy("created_at", "kafka_offset")
    last = Window.partitionBy("order_id").orderBy(F.desc("occurred_at"), F.desc("kafka_offset"))
    created = (ev.where("event_type = 'order.created'")
               .select(j("order_id").alias("order_id"), "user_id", F.col("occurred_at").alias("created_at"),
                       F.coalesce("city", F.lit("Unknown")).alias("city"),
                       F.coalesce(j("payment_method"), F.lit("Unknown")).alias("payment_method"),
                       j("total_price", "double").alias("total_price"), j("items").alias("items"), "kafka_offset")
               .where("order_id IS NOT NULL")
               .withColumn("rn", F.row_number().over(first)).where("rn = 1").drop("rn", "kafka_offset"))
    status = (ev.where("event_type = 'order.status_changed'")
              .select(j("order_id").alias("order_id"), F.lower(j("status")).alias("status"),
                      "occurred_at", "kafka_offset", j("total_price", "double").alias("status_total"))
              .where("order_id IS NOT NULL")
              .withColumn("rn", F.row_number().over(last)).where("rn = 1").drop("rn"))
    orders = (created.join(status.select("order_id", "status"), "order_id", "left")
              .withColumn("final_status", F.coalesce("status", F.lit("processing")))
              .withColumn("day", pk_day("created_at")).drop("status").cache())

    daily_sales = (orders.groupBy("day", "city", "payment_method").agg(
        F.count("*").alias("orders"),
        F.sum((F.col("final_status") == "delivered").cast("long")).alias("delivered_orders"),
        F.sum((F.col("final_status") == "cancelled").cast("long")).alias("cancelled_orders"),
        F.sum("total_price").alias("gross_value"),
        F.sum(F.when(F.col("final_status") == "delivered", F.col("total_price")).otherwise(0.0)).alias("revenue"))
        .withColumn("open_orders", F.col("orders") - F.col("delivered_orders") - F.col("cancelled_orders"))
        .withColumn("avg_order_value", F.round(F.col("gross_value") / F.col("orders"), 2))
        .select("day", "city", "payment_method", "orders", "delivered_orders", "cancelled_orders", "open_orders",
                F.round("gross_value", 2).alias("gross_value"), F.round("revenue", 2).alias("revenue"), "avg_order_value"))

    # ── top_products: cancel na hue orders ki items ──
    lines = (orders.where("final_status <> 'cancelled'")
             .withColumn("item", F.explode_outer(F.from_json("items", ITEMS_SCHEMA)))
             .select("order_id", "day", "created_at", F.col("item.product_id").alias("product_id"),
                     F.col("item.name").alias("product_name"), F.col("item.quantity").alias("quantity"),
                     F.col("item.price").alias("price")))
    top_products = (lines.where("product_id IS NOT NULL").groupBy("day", "product_id").agg(
        F.max_by("product_name", "created_at").alias("product_name"),
        F.countDistinct("order_id").alias("orders"),
        F.sum("quantity").alias("units"),
        F.round(F.sum(F.col("quantity") * F.col("price")), 2).alias("revenue")))

    # ── cart_abandonment: user-din ke hisaab se. Usi din order na dene wala = abandon ──
    carts = (ev.where("event_type = 'cart.item_added' AND user_id IS NOT NULL")
             .select("user_id", pk_day("occurred_at").alias("day"),
                     (j("quantity", "double") * j("unit_price", "double")).alias("line_value"))
             .groupBy("user_id", "day").agg(F.sum("line_value").alias("cart_value")))
    ordered = orders.where("user_id IS NOT NULL").select("user_id", "day").distinct().withColumn("ordered", F.lit(1))
    cu = (carts.join(ordered, ["user_id", "day"], "left")
          .withColumn("ordered", F.coalesce("ordered", F.lit(0)))
          .withColumn("free", F.col("cart_value") > FREE_SHIPPING_ABOVE))
    agg = cu.groupBy("day").agg(
        F.count("*").alias("cart_users"), F.sum("ordered").alias("ordered_users"),
        F.sum(F.col("free").cast("int")).alias("free_shipping_carts"),
        F.sum(F.when(F.col("free"), 1 - F.col("ordered")).otherwise(0)).alias("free_shipping_abandoned"),
        F.sum((~F.col("free")).cast("int")).alias("paid_shipping_carts"),
        F.sum(F.when(~F.col("free"), 1 - F.col("ordered")).otherwise(0)).alias("paid_shipping_abandoned"))
    cart_abandonment = (agg.withColumn("abandoned_users", F.col("cart_users") - F.col("ordered_users"))
                        .withColumn("abandonment_rate", rate(F.col("abandoned_users"), F.col("cart_users")))
                        .withColumn("free_shipping_rate", rate(F.col("free_shipping_abandoned"), F.col("free_shipping_carts")))
                        .withColumn("paid_shipping_rate", rate(F.col("paid_shipping_abandoned"), F.col("paid_shipping_carts")))
                        .select("day", "cart_users", "ordered_users", "abandoned_users", "abandonment_rate",
                                "free_shipping_carts", "free_shipping_abandoned", "free_shipping_rate",
                                "paid_shipping_carts", "paid_shipping_abandoned", "paid_shipping_rate"))

    # ── delivery_delay: ek row har delivered/failed delivery ki. Ghanta dispatch (assigned) ka ──
    d = (ev.where("event_type = 'delivery.status_changed'")
         .select(j("order_id").alias("order_id"), j("status").alias("status"), j("rider_id").alias("rider_id"),
                 "city", j("distance_km", "double").alias("distance_km"),
                 j("promised_minutes", "int").alias("promised_minutes"), j("actual_minutes", "int").alias("actual_minutes"),
                 j("delay_minutes", "int").alias("delay_minutes"), j("is_raining", "boolean").alias("is_raining"),
                 "occurred_at", "kafka_offset").where("order_id IS NOT NULL").cache())
    assigned = d.where("status = 'assigned'").groupBy("order_id").agg(F.min("occurred_at").alias("assigned_at"))
    done = (d.where("status IN ('delivered', 'failed')")
            .withColumn("rn", F.row_number().over(last)).where("rn = 1").drop("rn"))
    delivery_delay = (done.join(assigned, "order_id", "left")
                      .withColumn("at", F.coalesce("assigned_at", "occurred_at"))
                      .withColumn("local", F.from_utc_timestamp("at", TZ))
                      .select("order_id", F.to_date("local").alias("day"), F.hour("local").alias("hour"),
                              "city", "rider_id", "status", "distance_km", "promised_minutes", "actual_minutes",
                              "delay_minutes", (F.col("delay_minutes") > 0).alias("is_delayed"), "is_raining"))

    # status wale order jin ka order.created nahi mila (quarantine mein gaya): sirf report ke liye
    orphans = status.join(created.select("order_id"), "order_id", "left_anti")
    raw_order_ids = ev.where("event_type = 'order.created'").select(j("order_id").alias("o")).where("o IS NOT NULL")
    return {"daily_sales": daily_sales, "top_products": top_products,
            "cart_abandonment": cart_abandonment, "delivery_delay": delivery_delay}, {
        "orders": orders, "status": status, "lines": lines, "orphans": orphans,
        "created_ids": raw_order_ids.distinct(), "delivered_ids": done}


def run_checks(tables, info):
    """(naam, theek?, tafseel) ki list. Koi bhi fail ho to gold nahi badalta."""
    one = lambda df: df.collect()[0]
    orders, status = info["orders"], info["status"]
    out = []

    def check(name, ok, detail):
        out.append((name, bool(ok), detail))

    for name, df in tables.items():
        n = df.count()
        check(f"{name}: khali nahi", n > 0, f"{n:,} rows")

    ds = one(tables["daily_sales"].agg(F.sum("orders"), F.sum("revenue"), F.sum("gross_value"), F.min("revenue"),
                                       F.sum("delivered_orders"), F.sum("cancelled_orders"), F.sum("open_orders")))
    created_ids = info["created_ids"].count()
    check("daily_sales: orders ka jor = silver ke order.created (order_id unique)", ds[0] == created_ids,
          f"{ds[0]:,} vs {created_ids:,}")
    # revenue dusre raaste se: order.status_changed ki apni total_price (sirf wo orders jin ka order.created hai)
    alt = one(status.where("status = 'delivered'").join(orders.select("order_id"), "order_id")
              .agg(F.round(F.sum("status_total"), 2)))[0]
    check("daily_sales: revenue = status events se nikala hua delivered total", abs((ds[1] or 0) - (alt or 0)) < 0.01,
          f"{ds[1]:,.2f} vs {alt:,.2f}")
    check("daily_sales: revenue <= gross, koi negative nahi", ds[1] <= ds[2] and ds[3] >= 0, f"min revenue {ds[3]}")
    check("daily_sales: delivered + cancelled + open = orders", ds[4] + ds[5] + ds[6] == ds[0], f"{ds[4] + ds[5] + ds[6]:,}")

    nulls = one(orders.agg(F.sum(F.col("total_price").isNull().cast("int")),
                           F.sum(F.col("items").isNull().cast("int")),
                           F.sum((F.col("total_price") < 0).cast("int"))))
    check("orders: total_price aur items null nahi", (nulls[0] or 0) == 0 and (nulls[1] or 0) == 0, f"null price {nulls[0]}, null items {nulls[1]}")
    bad_lines = info["lines"].where("product_id IS NULL OR quantity IS NULL OR price IS NULL OR quantity <= 0 OR price < 0").count()
    check("top_products: har item ka product, quantity aur price theek", bad_lines == 0, f"{bad_lines:,} kharab item lines")
    tp = one(tables["top_products"].agg(F.sum("units"), F.sum("revenue")))
    lines_units = info["lines"].agg(F.sum("quantity")).collect()[0][0]
    check("top_products: units ka jor = cancel na hue orders ki items", tp[0] == lines_units, f"{tp[0]:,} vs {lines_units:,}")

    ca = one(tables["cart_abandonment"].agg(
        F.sum((F.col("ordered_users") > F.col("cart_users")).cast("int")),
        F.sum((F.col("abandonment_rate") < 0).cast("int") + (F.col("abandonment_rate") > 1).cast("int")),
        F.sum((F.col("free_shipping_carts") + F.col("paid_shipping_carts") != F.col("cart_users")).cast("int"))))
    check("cart_abandonment: ordered <= carts, rate 0..1, free + paid = carts", sum(x or 0 for x in ca) == 0,
          f"ghalat rows: ordered>carts {ca[0]}, rate range se bahar {ca[1]}, free+paid alag {ca[2]}")

    dd = one(tables["delivery_delay"].agg(
        F.count("*"), F.countDistinct("order_id"), F.sum((F.col("actual_minutes") <= 0).cast("int")),
        F.sum(F.col("delay_minutes").isNull().cast("int"))))
    check("delivery_delay: order_id unique", dd[0] == dd[1], f"{dd[0]:,} rows, {dd[1]:,} unique")
    expected = info["delivered_ids"].select("order_id").distinct().count()
    check("delivery_delay: har delivered/failed order ki ek row", dd[0] == expected, f"{dd[0]:,} vs {expected:,}")
    check("delivery_delay: actual_minutes > 0 aur delay_minutes maujood", (dd[2] or 0) == 0 and (dd[3] or 0) == 0, f"{dd[2]}, {dd[3]}")
    return out


def pg(spark, url, user, password):
    props = spark._jvm.java.util.Properties()
    props.setProperty("user", user)
    props.setProperty("password", password)
    return spark._jvm.org.postgresql.Driver().connect(url, props)


def sql(conn, statement):
    st = conn.createStatement()
    try:
        st.execute(statement)
    finally:
        st.close()


def scalar(conn, statement):
    st = conn.createStatement()
    try:
        rs = st.executeQuery(statement)
        rs.next()
        return rs.getLong(1)
    finally:
        st.close()


def publish(spark, tables, url, user, password):
    props = {"user": user, "password": password, "driver": "org.postgresql.Driver", "batchsize": "10000"}
    conn = pg(spark, url, user, password)
    try:
        for statement in DDL:
            sql(conn, statement)
        counts = {}
        for name, df in tables.items():
            counts[name] = df.count()
            df.coalesce(2).write.jdbc(url, f"gold_staging.{name}", "overwrite", props)
            got = scalar(conn, f"SELECT count(*) FROM gold_staging.{name}")
            if got != counts[name]:
                raise RuntimeError(f"staging.{name}: {got} rows likhi, {counts[name]} honi chahiye thin. gold nahi badla")
        conn.setAutoCommit(False)
        try:
            for name, df in tables.items():
                cols = ", ".join(f'"{c}"' for c in df.columns)
                sql(conn, f"TRUNCATE TABLE gold.{name}")
                sql(conn, f"INSERT INTO gold.{name} ({cols}) SELECT {cols} FROM gold_staging.{name}")
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.setAutoCommit(True)
        for name in tables:
            live = scalar(conn, f"SELECT count(*) FROM gold.{name}")
            if live != counts[name]:
                raise RuntimeError(f"gold.{name}: {live} rows hain, {counts[name]} honi chahiye thin")
            sql(conn, f"DROP TABLE IF EXISTS gold_staging.{name}")
        return counts
    finally:
        conn.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default=f"s3a://{os.environ.get('S3_BUCKET', 'bazaaro-lake-v2')}",
                    help="lake ka root (s3a://bucket ya local folder)")
    ap.add_argument("--check-only", action="store_true", help="sirf tables banao aur checks chalao, Postgres mein kuch na likho")
    a = ap.parse_args()
    env = os.environ.get
    password = env("POSTGRES_PASSWORD", "")
    if not password and not a.check_only:
        raise SystemExit("POSTGRES_PASSWORD set nahi hai. .env mein likho (docs/GOLD.md)")
    url = f"jdbc:postgresql://{env('POSTGRES_HOST', 'postgres')}:{env('POSTGRES_PORT', '5432')}/{env('POSTGRES_DB', 'warehouse')}"

    spark = build_session("gold")
    tables, info = build_tables(spark.read.parquet(f"{a.base}/silver/events/"))
    results = run_checks(tables, info)
    print("=== GOLD CHECKS ===")
    for name, ok, detail in results:
        print(f"[{'OK  ' if ok else 'FAIL'}] {name}  ({detail})")
    print(f"INFO: order.created ke baghair status wale orders (quarantine ka asar): {info['orphans'].count():,}")
    if not all(ok for _, ok, _ in results):
        raise SystemExit("Checks fail: Postgres mein kuch nahi likha")
    if a.check_only:
        print("CHECK ONLY: Postgres mein kuch nahi likha")
        return
    counts = publish(spark, tables, url, env("POSTGRES_USER", "bazaaro"), password)
    print("=== GOLD REPORT ===")
    for name, n in counts.items():
        print(f"gold.{name:18s} {n:>10,} rows")
    print("GOLD OK")
    spark.stop()


if __name__ == "__main__":
    main()
