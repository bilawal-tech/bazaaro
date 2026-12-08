# Gold layer: Postgres warehouse

Silver (saaf events) se 4 business tables banti hain aur Postgres ke `gold` schema mein jati hain. Dashboard (Metabase) aur ML yahin se parhenge.

```
Silver (S3) -> gold job (Spark) -> checks -> gold_staging -> gold (Postgres, ek transaction mein)
```

## Pehli baar
1. Root ki `.env` file mein apna password likho (git mein nahi jati, chat mein mat bhejo):
   ```
   POSTGRES_PASSWORD=apna-password
   ```
2. Lake aur silver pehle se chalu/bana hona chahiye:
   ```powershell
   docker compose --profile streaming --profile lake up -d
   docker compose --profile silver run --rm --pull never silver
   ```
3. Postgres image download (ek baar) aur gold chalao:
   ```powershell
   docker compose --profile gold pull postgres
   docker compose --profile gold run --rm --pull never gold
   ```
Aakhir mein `GOLD OK` aana chahiye. Pehli baar Postgres ka JDBC driver bhi download hota hai.

**Postgres ka password pehli baar jo diya wohi volume mein ban jata hai.** Baad mein `.env` mein badla to purane volume par login fail hoga.
Naye password ke liye volume saaf karna parta hai: `docker compose --profile gold down` phir `docker volume rm bazaaro_pg-data` (gold ka data mit jata hai, job dobara bana deti hai).

Sirf checks (Postgres mein kuch likhe bagair):
```powershell
docker compose --profile gold run --rm --pull never gold /work/gold/gold_job.py --check-only
```

## Postgres se judna
Laptop se: `localhost:5433`, database `warehouse`, user `bazaaro`, password wohi jo `.env` mein hai (sirf apne laptop se, bahar se nahi).
```powershell
docker compose --profile gold exec postgres psql -U bazaaro -d warehouse
```
```sql
SELECT * FROM gold.daily_sales ORDER BY day DESC LIMIT 10;
```

## Tables
Din Pakistan ke waqt (UTC+5) ke hisaab se hai, warna raat ke order agle din chale jate.

| Table | Ek row kya hai | Mukhya columns |
|---|---|---|
| `gold.daily_sales` | order ka din x shehar x payment method | `orders`, `delivered_orders`, `cancelled_orders`, `open_orders`, `gross_value` (sab orders), `revenue` (sirf delivered), `avg_order_value` |
| `gold.top_products` | order ka din x product | `orders`, `units`, `revenue` (cancel na hue orders ki items) |
| `gold.cart_abandonment` | din | `cart_users`, `ordered_users`, `abandoned_users`, `abandonment_rate`, free/paid shipping ke hisaab se alag ginti aur rate |
| `gold.delivery_delay` | ek delivery (delivered ya failed) | `city`, `rider_id`, `distance_km`, `promised_minutes`, `actual_minutes`, `delay_minutes`, `is_delayed`, `is_raining`, `hour` (dispatch ka ghanta) |

**Tareefen:**
- Order ka din = `order.created` ka din. Order ki halat = aakhri `order.status_changed` (na ho to `processing`).
- **Cart abandon:** us din jis user ne `cart.item_added` kiya aur usi (Pakistan) din koi order nahi diya. Cart ki qeemat us din ke saare `item_added` ka jor hai (hataye hue items alag se nahi ghatate). Free shipping = qeemat 1,000 se upar.
- **Delay:** `delay_minutes = actual - promised`, negative matlab jaldi pohancha.

## Checks (fail hon to Postgres mein kuch nahi likha jata)
- Har table khali nahi.
- `daily_sales` ke orders ka jor = Silver ke unique `order.created`.
- `revenue` = `order.status_changed` ki apni total_price se nikala hua delivered total (dusra raasta).
- delivered + cancelled + open = orders; revenue <= gross.
- `top_products` ki units = cancel na hue orders ki items ka jor; har item mein product, quantity, price theek.
- `cart_abandonment`: ordered <= carts, rate 0 se 1, free + paid = carts.
- `delivery_delay`: order_id unique, har delivered/failed order ki ek row.

Report mein ek `INFO` line bhi aati hai: kitne orders ka sirf status mila magar `order.created` quarantine mein gaya. Wo gold mein nahi aate.

## Jaanni hui hadein
- **Free shipping ka fark simulator ke data mein nahi hai:** simulator ke 60 products mein koi bhi 1,000 se sasta nahi, is liye `paid_shipping_carts` hamesha 0 hai. Columns asli website ke data ke liye hain. ML mein is signal ke liye simulator ki qeematein badal kar data dobara banana parega.
- Order ke `items` ke andar ki values Silver check nahi karta; Gold ke checks unhein pakadte hain (kharab item ho to job rukti hai).
- Table ka dhancha badalna ho to purani `gold.*` table drop karke job dobara chalao (`CREATE TABLE IF NOT EXISTS` purani table ko nahi badalta).
- Do gold jobs ek saath mat chalao.

Tests: `lake/tests/test_gold_job.py` (pyspark + Java chahiye; Postgres nahi).

Airflow se roz chalane ke liye: `docs/AIRFLOW.md`.
Dashboards (Metabase): `docs/METABASE.md`.
