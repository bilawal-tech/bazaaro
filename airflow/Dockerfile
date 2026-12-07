# Airflow + Java + PySpark: DAG ke tasks yahin se spark-submit chalate hain (docs/AIRFLOW.md)
FROM apache/airflow:3.1.8

USER root
# Java Spark ke liye. default-jre Debian ka Java 17/21 hai, dono Spark 4 par chalte hain
RUN apt-get update \
    && apt-get install -y --no-install-recommends default-jre-headless \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /opt/airflow/data /opt/airflow/ivy \
    && chown -R airflow:0 /opt/airflow/data /opt/airflow/ivy

USER airflow
# Spark image (spark:4.0.5-python3) wala hi version, taake silver/gold wahi chalein jo test ho chuke hain
RUN pip install --no-cache-dir pyspark==4.0.5
