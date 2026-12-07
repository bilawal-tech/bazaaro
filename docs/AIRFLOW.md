# Airflow: pipeline ko schedule par chalana

Airflow ek scheduler hai (Apache project). DAG `bazaaro_lake_pipeline` Silver aur Gold ko tarteeb se chalata hai:

```
silver  ->  gold
```

- `silver`: bronze se saaf events + quarantine (`lake/silver/silver_job.py`), reconciliation ke saath.
- `gold`: Silver se 4 tables, 15 checks, phir Postgres (`lake/gold/gold_job.py`).
- Data quality checks in jobs ke andar hain. Job fail ho to task `failed` hota hai aur `gold` nahi chalta. Gold ke checks fail hon to Postgres ka purana data waisa hi rehta hai.
- Har run poora Silver/Gold dobara banata hai (full refresh), is liye dobara chalana mehfooz hai.
- Schedule: roz **2:00 baje Pakistan ke waqt**. Har step ek baar retry karta hai (2 minute baad). Ek waqt mein sirf ek run (`max_active_runs=1`). `catchup=False`: purane din dobara nahi chalte.

DAG file: `airflow/dags/bazaaro_lake_pipeline.py`. Image: `airflow/Dockerfile` (Airflow 3.1.8 + Java + PySpark 4.0.5).

## Pehli baar
1. Root ki `.env` mein UI ka password likho (git mein nahi jati, chat mein mat bhejo). Sirf harf aur number rakho:
   ```powershell
   $b = New-Object byte[] 18
   [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
   $pw = ([Convert]::ToBase64String($b)) -replace '[+/=]','x'
   Add-Content -Path .env -Value "`nAIRFLOW_ADMIN_PASSWORD=$pw"
   Remove-Variable pw, b
   ```
   `POSTGRES_PASSWORD` pehle se `.env` mein hona chahiye (`docs/GOLD.md`).
2. Lake chalu karo (Silver S3 se parhta hai) aur Silver/Gold pehle ek baar haath se chala chuke ho:
   ```powershell
   docker compose --profile streaming --profile lake up -d
   ```
3. Airflow build karke chalao (Postgres bhi saath chalta hai). Pehli baar Java, PySpark aur Airflow download hote hain, kuch minute lagte hain:
   ```powershell
   docker compose --profile airflow up -d --build airflow
   docker compose --profile airflow ps
   ```
   `airflow` ka status `healthy` hone mein 1 se 2 minute lagte hain.
4. Browser mein `http://localhost:8081` (8080 Kafka UI ka hai): user `admin`, password wohi jo `.env` mein `AIRFLOW_ADMIN_PASSWORD` hai.
5. DAG `bazaaro_lake_pipeline` shuru mein **paused** hota hai. Pehle haath se chalao: DAG kholo, **Trigger** dabao, aur `silver` phir `gold` ke hare hone ka intezaar karo. Task ka log us par click karke dikhta hai.
6. Theek chale to toggle se **unpause** karo. Phir wo roz 2 baje chalega, **magar sirf tab jab laptop chalu aur Docker Desktop khula ho.**

Pehli run mein jars download hote hain (alag volume `airflow-ivy`), is liye ye baad ki runs se dheemi hoti hai.

## Rozmarra
```powershell
docker compose --profile airflow up -d airflow     # chalao
docker compose --profile airflow stop airflow      # band karo (data rehta hai)
docker compose --profile airflow logs --tail 50 airflow
```
Airflow ka database aur logs volume `bazaaro_airflow-data` mein hain. Password badalna ho to `.env` badlo aur `docker compose --profile airflow up -d airflow` dobara chalao.

## Jaanni hui hadein
- **Laptop band ho to schedule nahi chalta.** Ye local setup hai. Asli production mein Airflow server par chalta hai.
- **Setup sirf local ke liye hai:** `airflow standalone` (ek container mein sab kuch) aur SQLite. Production mein alag scheduler, webserver aur Postgres hota hai.
- **Spark `local[4]`, 3 GB:** Docker Desktop ko kam az kam 6 GB memory do. Airflow chalate waqt Kafka aur simulator band rakhna behtar hai.
- **Full refresh:** data barhne par dheema ho jayega. Incremental load baad ka kaam hai.
- Silver ka answer key score (`score.py`) DAG mein nahi hai, kyunke wo sirf simulator ke data ke liye hai.

## Test
`airflow/tests/test_dag.py` DAG ka dhancha aur commands check karta hai (Airflow install ho to; Postgres ya Docker ki zaroorat nahi).
