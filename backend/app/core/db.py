from pathlib import Path
import duckdb


def query_parquet(sql: str, params: list | tuple | None = None) -> list[dict]:
    """Execute a parameterized read-only SQL query using DuckDB and return row dicts."""
    con = duckdb.connect(database=":memory:", read_only=False)
    try:
        rel = con.execute(sql, params or [])
        columns = [desc[0] for desc in rel.description]
        rows = rel.fetchall()
        return [dict(zip(columns, row)) for row in rows]
    finally:
        con.close()


def parquet_exists(path: Path) -> bool:
    return path.exists() and path.is_file()