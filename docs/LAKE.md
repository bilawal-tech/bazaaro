# Data Lake: Bronze layer

Kafka ke saare `bazaaro.*` topics raw Parquet files ki shakal mein S3 (locally SeaweedFS) mein jama hote hain.
Ye "Bronze" layer hai: data **jaisa aaya waisa hi** rakha jata hai, koi parsing ya safai nahi. Toota hua JSON, duplicates, galat types, sab mehfooz.
Safai Silver layer (Spark, neeche) mein hoti hai.

```
Kafka topics -> bronze-writer (Python) -> S3 bucket "bazaaro-lake" (SeaweedFS)
```

## Chalana

```powershell
docker compose --profile streaming --profile lake up -d --build
docker compose logs -f bronze-writer
```
- Files dekhne ka web UI: http://localhost:8888/buckets/ (bucket `bazaaro-lake`, phir `bronze`). Bucket pehli baar khud ban jata hai.
- S3 API: `http://localhost:8333`, keys `bazaaro` / `bazaaro-local-pass` (`lake/seaweedfs-s3.json`, sirf local development ke liye).
- Pehli baar S3 store ko uthne mein 10-20 second lagte hain, writer tab tak khud intezaar karta hai.
- Writer purane messages bhi padhta hai (`earliest`), to Kafka mein jo pehle se hai wo bhi lake mein aa jata hai.
- Naye events aate rahein to har 30 second (ya 50,000 messages) par naya file banta hai.

**MinIO kyun nahi:** MinIO ne Sept 2026 mein apni Docker images (Docker Hub aur quay.io) hata di, aur community edition sirf source code rah gayi. SeaweedFS open source (Apache-2.0) hai aur S3 API deta hai, to code mein koi farq nahi: writer sirf S3 se baat karta hai.

Kuch data bhejne ke liye: `simulator/` (docs/SIMULATOR.md) ya website par load test.

## Folder ka dhancha

```
bazaaro-lake/bronze/
  topic=bazaaro.orders/
    ingest_date=2026-11-28/
      hour=18/
        p0-120-4119.parquet        # partition 0, offsets 120 se 4119
```
Partition **ingestion time** (Kafka timestamp) par hai, event ke `occurred_at` par nahi, kyunke bronze kuch parse nahi karta aur `occurred_at` ganda ya future ka ho sakta hai. Silver mein event time par dobara partition hota hai.

## Parquet ke columns

| Column | Matlab |
|---|---|
| `topic`, `partition`, `offset` | Kafka mein is message ki jagah. **`(topic, partition, offset)` unique key hai** |
| `kafka_timestamp` | Kafka ne kab liya (UTC) |
| `key` | Message key (order id, user id...) |
| `value` | Poora message **raw text** (JSON ki shakal mein, magar string; toota hua bhi) |
| `ingested_at` | Writer ne kab padha |

## Delivery guarantee

**At-least-once.** Pehle Parquet file likhi jati hai, **phir** Kafka offset commit hota hai. Writer beech mein crash ho jaye to kuch messages dobara likhe ja sakte hain (duplicate rows). Silver mein `(topic, partition, offset)` aur `event_id` par dedupe hoga.

## Padhna (check karne ke liye)

Web UI (localhost:8888) mein files dekho, ya Python mein (laptop par, `pip install pyarrow s3fs` ya `duckdb`):

```python
import pyarrow.dataset as ds, pyarrow.fs as fs
s3 = fs.S3FileSystem(endpoint_override="localhost:8333", scheme="http",
                     access_key="bazaaro", secret_key="bazaaro-local-pass")
t = ds.dataset("bazaaro-lake/bronze/topic=bazaaro.orders", filesystem=s3, format="parquet", partitioning="hive").to_table()
print(t.num_rows); print(t.slice(0, 3).to_pylist())
```

## Silver layer (Spark)

`lake/silver/silver_job.py` bronze ko parh kar do cheezein likhta hai:

| Raasta | Kya hai | Partition |
|---|---|---|
| `silver/events/` | saaf events, `event_id` unique | `topic`, `event_date` (`occurred_at`, UTC) |
| `silver/quarantine/` | kharab messages: asli text (`value`), `reason` (pehli wajah), `reasons` (saari) | `topic` |

```powershell
docker compose --profile streaming --profile lake up -d
docker compose --profile silver run --rm silver
```
Bucket `.env` ke `S3_BUCKET` se aata hai (default `bazaaro-lake-v2`). Har run poora silver dobara banata hai (overwrite).
Do silver jobs ek saath mat chalao. Beech mein ruk jaye to dobara chalao; bronze kabhi nahi badalta.

| `reason` | Kab |
|---|---|
| `bad_json` | JSON toota hua |
| `invalid_envelope` | `event_id`, `occurred_at` ya `data` gayab/ghalat, anjaan `event_type` ya `schema_version` |
| `missing_field` | us `event_type` ka lazmi field gayab |
| `bad_type` | number wale field mein text ya null |
| `negative_value` | quantity ya qeemat 0 se kam (`delta` aur `delay_minutes` negative ho sakte hain) |
| `future_time` | `occurred_at`, Kafka ke waqt se 5 minute se zyada aage |
| `null_user` | cart, order, payment ya delivery status mein `user_id` null |

`city` column saaf kiya hua hai (`" kARACHI "` -> `Karachi`); `data` ke andar asli text hi rehta hai, to Gold mein `city` column use karo.

**Hisab:** `bronze = offset duplicates + quarantine + event duplicates + silver`. Silver mein `event_id` unique na ho to job likhne se pehle fail hoti hai.

**Answer key se jaanch:**
```powershell
docker compose --profile silver run --rm silver /work/silver/score.py --truth /truth/truth_v2.jsonl
```
`no_effect`: simulator ne event chuna magar badalne wali field thi hi nahi (jaise click mein `quantity`). `allowed`: `null_user`
aise event mein jahan null theek hai (rules wahan asli null aur daale gaye null mein farq nahi kar sakte).

Silver ke baad Gold (Postgres): `docs/GOLD.md`.

Tests (`lake/tests/test_silver_job.py`) ke liye `pyspark` aur Java chahiye; na hon to skip ho jate hain.

## Asli AWS S3 par jana

Code wahi rehta hai, sirf settings badalti hain (`lake/bronze_writer.py` environment variables):

| Variable | SeaweedFS (local) | AWS S3 |
|---|---|---|
| `S3_ENDPOINT` | `http://s3:8333` | khali chhor do |
| `S3_BUCKET` | `bazaaro-lake` | tumhara bucket (naam poori duniya mein unique) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | `bazaaro` / `bazaaro-local-pass` | IAM user ki keys (sirf us bucket ki permission) |
| `AWS_REGION` | - | jaise `ap-south-1` |

AWS keys `.env` mein rakho, chat ya git mein kabhi nahi.

## Tests

```powershell
cd lake
pip install -r requirements-dev.txt
pytest
```
(moto ek nakli S3 chalata hai: partitioning, raw values, idempotent rewrite, missing timestamp, bucket ka intezaar aur galat keys.)

## Settings

| Variable | Default | Matlab |
|---|---|---|
| `FLUSH_ROWS` | 50000 | itne messages par file likho |
| `FLUSH_SECONDS` | 30 | ya itne second baad (jo pehle ho) |
| `TOPIC_PATTERN` | `^bazaaro\..*` | kaunse topics (regex) |
| `CONSUMER_GROUP` | `bronze-writer` | Kafka consumer group |
