"""DAG ke tests. Airflow install na ho to skip. Chalana: python -m pytest airflow/tests"""
import importlib.util
import os

import pytest

pytest.importorskip("airflow")
DAGS = os.path.join(os.path.dirname(__file__), "..", "dags")


@pytest.fixture(scope="module")
def dag():
    """DAG file seedha import karte hain (Airflow ke database ki zaroorat nahi)."""
    spec = importlib.util.spec_from_file_location("bazaaro_lake_pipeline", os.path.join(DAGS, "bazaaro_lake_pipeline.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.dag


def test_order_and_settings(dag):
    assert [t.task_id for t in dag.topological_sort()] == ["silver", "gold"]
    assert dag.timezone.name == "Asia/Karachi"
    assert dag.get_task("gold").upstream_task_ids == {"silver"}
    assert dag.catchup is False and dag.max_active_runs == 1
    assert dag.get_task("silver").retries == 1


def test_commands_match_compose_services(dag):
    silver, gold = dag.get_task("silver").bash_command, dag.get_task("gold").bash_command
    assert "silver/silver_job.py" in silver and "hadoop-aws" in silver and "postgresql" not in silver
    assert "gold/gold_job.py" in gold and "hadoop-aws" in gold and "org.postgresql:postgresql" in gold
    for cmd in (silver, gold):
        assert "--master 'local[4]'" in cmd and "--driver-memory 3g" in cmd and "--base" in cmd
