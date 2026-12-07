"""Bazaaro lake pipeline: bronze -> silver -> gold (Postgres).

  silver  : bronze se saaf events + quarantine, reconciliation (lake/silver/silver_job.py)
  gold    : silver se 4 business tables, 15 checks, phir Postgres (lake/gold/gold_job.py)

Data quality checks in jobs ke andar hain. Koi job fail ho to Airflow us task ko "failed" dikhata hai aur gold nahi chalta.
Har run poora silver/gold dobara banata hai (full refresh), is liye dobara chalana mehfooz hai.
Schedule roz 2:00 Pakistan ke waqt. DAG pehle paused hota hai: UI se haath se trigger karo, phir unpause (docs/AIRFLOW.md).
"""
import os
import shlex
from datetime import timedelta

import pendulum
from airflow.providers.standard.operators.bash import BashOperator
from airflow.sdk import DAG

LAKE_DIR = os.environ.get("LAKE_DIR", "/opt/airflow/lake")
BASE = os.environ.get("LAKE_BASE") or f"s3a://{os.environ.get('S3_BUCKET', 'bazaaro-lake-v2')}"
IVY_DIR = os.environ.get("SPARK_IVY_DIR", "/opt/airflow/ivy")
S3_ENDPOINT = os.environ.get("S3_ENDPOINT", "http://s3:8333")
# Pehli baar jars download hote hain. Khali string = download nahi (sirf local test mein)
PKG_S3 = os.environ.get("SPARK_PKG_S3", "org.apache.hadoop:hadoop-aws:3.4.1")
PKG_PG = os.environ.get("SPARK_PKG_PG", "org.postgresql:postgresql:42.7.4")
EXTRA_ARGS = os.environ.get("SPARK_SUBMIT_EXTRA", "")


def spark_submit(script, packages):
    """Wahi spark-submit jo docker-compose ke silver/gold services mein chalta hai."""
    args = ["spark-submit", "--master", "local[4]", "--driver-memory", "3g"]
    packages = ",".join(p for p in packages if p)
    if packages:
        args += ["--packages", packages]
    for conf in (f"spark.jars.ivy={IVY_DIR}",
                 f"spark.hadoop.fs.s3a.endpoint={S3_ENDPOINT}",
                 "spark.hadoop.fs.s3a.endpoint.region=us-east-1",
                 "spark.hadoop.fs.s3a.path.style.access=true",
                 "spark.hadoop.fs.s3a.connection.ssl.enabled=false"):
        args += ["--conf", conf]
    args += shlex.split(EXTRA_ARGS) + [f"{LAKE_DIR}/{script}", "--base", BASE]
    return " ".join(shlex.quote(a) for a in args)


with DAG(
    dag_id="bazaaro_lake_pipeline",
    description="Bronze se Silver, phir Gold (Postgres)",
    schedule="0 2 * * *",
    start_date=pendulum.datetime(2026, 12, 1, tz="Asia/Karachi"),
    catchup=False,           # purane din dobara nahi chalte
    max_active_runs=1,       # do gold jobs ek saath nahi
    default_args={"retries": 1, "retry_delay": timedelta(minutes=2), "execution_timeout": timedelta(hours=2)},
    tags=["bazaaro", "lake"],
) as dag:
    silver = BashOperator(task_id="silver", bash_command=spark_submit("silver/silver_job.py", [PKG_S3]))
    gold = BashOperator(task_id="gold", bash_command=spark_submit("gold/gold_job.py", [PKG_S3, PKG_PG]))
    silver >> gold
