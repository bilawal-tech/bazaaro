# Metabase: Gold ka dashboard

Metabase ek free dashboard tool hai. Ye Postgres ke `gold` tables se charts banata hai. Ye sirf **parhta** hai, data kabhi nahi badalta.

```
Gold (Postgres) -> metabase_ro (sirf parhne wala user) -> Metabase -> dashboards
```

## Pehli baar setup

Pehle `docs/GOLD.md` wala Gold ek baar chal chuka ho (Postgres mein `gold` tables hon).

**1. Read-only user aur Metabase ka database banao (sirf ek baar).** Password khud ban kar `.env` mein jata hai, screen par nahi aata:
```powershell
cd "$HOME\Desktop\bazaaro"
docker compose --profile gold up -d postgres
$b = New-Object byte[] 18
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$pw = ([Convert]::ToBase64String($b)) -replace '[+/=]','x'
Add-Content -Path .env -Value "`nMETABASE_RO_PASSWORD=$pw"
Get-Content .\warehouse\metabase_ro.sql | docker compose --profile gold exec -T postgres psql -U bazaaro -d warehouse -v ON_ERROR_STOP=1 -v pw=$pw
"CREATE DATABASE metabase;" | docker compose --profile gold exec -T postgres psql -U bazaaro -d postgres
Remove-Variable pw, b
```
Aakhir mein `CREATE DATABASE` aana chahiye. Agar `database "metabase" already exists` aaye to theek hai.

**2. Metabase chalao.** Pehli baar image download hoti hai, aur chalne mein 1 se 2 minute lagte hain:
```powershell
docker compose --profile dashboard up -d metabase
docker compose --profile dashboard ps
```
`metabase` ka status `healthy` hona chahiye.

**3. Browser mein `http://localhost:3000` kholo.** Pehli baar setup wizard aata hai:
- Apna naam, email aur password: ye Metabase ka admin account hai, apni marzi ka rakho (isay `.env` mein nahi rakhna).
- Database jorte waqt **PostgreSQL** chuno:

| Field | Value |
|---|---|
| Host | `postgres` |
| Port | `5432` |
| Database name | `warehouse` |
| Username | `metabase_ro` |
| Password | `.env` ka `METABASE_RO_PASSWORD` |

Password screen par dikhaye bagair clipboard mein copy karne ke liye:
```powershell
(Select-String -Path .env -Pattern '^METABASE_RO_PASSWORD=(.*)$').Matches.Groups[1].Value | Set-Clipboard
```
Phir password ke khane mein paste karo (Ctrl+V). Host `localhost` nahi, `postgres` likhna hai, kyunke Metabase Docker ke andar se jurta hai.

Database ka naam Metabase mein **Bazaaro Warehouse** rakh sakte ho.

## Chart kaise banta hai
Har chart ek SQL query hai. Menu ke naam Metabase ke version ke hisaab se thore alag ho sakte hain:
1. **New** (ya **+**) dabao, phir **SQL query**.
2. Database **Bazaaro Warehouse** chuno, neeche wali query paste karo, **Run** (Ctrl+Enter).
3. **Visualization** se chart ki qism chuno (har query ke saath likhi hai), aur **Save** karo.
4. Naya **Dashboard** banao (har dashboard ke neeche naam likha hai), aur saved charts usme **add** karo.

Din Pakistan ke waqt ke hain. Aakhri 1-2 din mein kuch orders abhi "open" hote hain, is liye `delivered_revenue` wahan kam dikhti hai, `order_value` nahi.

## Dashboard 1: Sales

#### Roz ki order value aur revenue (Line)
```sql
SELECT day, sum(gross_value) AS order_value, sum(revenue) AS delivered_revenue, sum(orders) AS orders
FROM gold.daily_sales
GROUP BY day
ORDER BY day
```

#### Shehar ke hisaab se orders (Bar)
```sql
SELECT city, sum(orders) AS orders
FROM gold.daily_sales
GROUP BY city
ORDER BY orders DESC
```

#### Payment method (Pie)
```sql
SELECT payment_method, sum(orders) AS orders
FROM gold.daily_sales
GROUP BY payment_method
```

#### Orders ki halat (Pie)
```sql
SELECT 'delivered' AS status, sum(delivered_orders) AS orders FROM gold.daily_sales
UNION ALL SELECT 'cancelled', sum(cancelled_orders) FROM gold.daily_sales
UNION ALL SELECT 'open', sum(open_orders) FROM gold.daily_sales
```

#### Top 10 products (Bar, revenue)
```sql
SELECT product_name, sum(units) AS units, sum(revenue) AS revenue
FROM gold.top_products
GROUP BY product_name
ORDER BY revenue DESC
LIMIT 10
```

#### Average order value (Number)
```sql
SELECT round(sum(gross_value) / sum(orders), 0) AS avg_order_value
FROM gold.daily_sales
```

## Dashboard 2: Cart abandonment
Abandon: us din cart mein cheez daali aur usi din order nahi diya (`docs/GOLD.md`).

#### Roz ka abandonment rate (Line)
```sql
SELECT day, round(100 * abandonment_rate, 1) AS abandonment_pct
FROM gold.cart_abandonment
ORDER BY day
```

#### Cart banane wale aur order dene wale (Line ya Bar)
```sql
SELECT day, cart_users, ordered_users
FROM gold.cart_abandonment
ORDER BY day
```

#### Kul abandonment (Number)
```sql
SELECT round(100.0 * sum(abandoned_users) / sum(cart_users), 1) AS abandonment_pct
FROM gold.cart_abandonment
```

**Free shipping ka chart abhi nahi:** simulator ke saare products 1,000 se mehnge hain, is liye `paid_shipping_*` columns khali hain (`docs/GOLD.md`).

## Dashboard 3: Delivery
`delay_minutes` = asal minute - wada kiya hua minute. Negative matlab jaldi pohancha. Delay sirf `delivered` orders par nikalte hain.

#### Shehar ke hisaab se average delay (Bar)
```sql
SELECT city, count(*) AS deliveries, round(avg(delay_minutes), 1) AS avg_delay_minutes
FROM gold.delivery_delay
WHERE status = 'delivered'
GROUP BY city
ORDER BY avg_delay_minutes DESC
```

#### Baarish aur saaf mausam (Bar)
```sql
SELECT CASE WHEN is_raining THEN 'Baarish' ELSE 'Saaf mausam' END AS weather,
       count(*) AS deliveries, round(avg(delay_minutes), 1) AS avg_delay_minutes
FROM gold.delivery_delay
WHERE status = 'delivered'
GROUP BY 1
```

#### Ghante ke hisaab se average delay (Line)
```sql
SELECT hour, count(*) AS deliveries, round(avg(delay_minutes), 1) AS avg_delay_minutes
FROM gold.delivery_delay
WHERE status = 'delivered'
GROUP BY hour
ORDER BY hour
```

#### Sab se zyada late riders (Table)
```sql
SELECT rider_id, count(*) AS deliveries, round(100.0 * avg(is_delayed::int), 1) AS delayed_pct
FROM gold.delivery_delay
WHERE status = 'delivered'
GROUP BY rider_id
HAVING count(*) >= 100
ORDER BY delayed_pct DESC
LIMIT 10
```

#### Late deliveries ka hissa (Number)
```sql
SELECT round(100.0 * avg(is_delayed::int), 1) AS delayed_pct
FROM gold.delivery_delay
WHERE status = 'delivered'
```

## Roz ka istemal
```powershell
docker compose --profile dashboard up -d metabase     # chalao
docker compose --profile dashboard stop metabase      # band karo (dashboards rehte hain)
```
Naya data dekhna ho to pehle Airflow ya `docker compose --profile gold run --rm gold` se Gold dobara banao, phir Metabase mein refresh karo.

## Jaanni hui hadein
- **Dashboards Metabase ke database mein hain, git mein nahi.** Portfolio ke liye unke screenshots `docs/` mein rakho.
- **Metabase ka apna data (users, dashboards) isi Postgres ke `metabase` database mein hai**, jo `bazaaro` user se jurta hai. Local ke liye theek hai; production mein alag Postgres hota hai.
- Data simulator ka hai, is liye numbers asli business ke nahi. Kuch products (jaise mehnge electronics) revenue par chha jate hain.
- Memory: Metabase ko 1 se 2 GB chahiye. Airflow aur Kafka jab zaroori na hon, band rakho.
- Port: Metabase `3000`, Airflow `8081`, Kafka UI `8080`.
