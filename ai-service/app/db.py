from functools import lru_cache

import pandas as pd
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from .config import settings

# Chỉ được đọc các view này (tài khoản erp_ai chỉ có SELECT trên chúng)
ALLOWED_VIEWS = {"v_daily_sales", "v_stock_levels"}


@lru_cache
def get_engine() -> Engine:
    return create_engine(settings.database_url, pool_pre_ping=True)


def daily_sales(branch_id: int, variant_id: int, days: int = 180) -> pd.DataFrame:
    """Doanh số theo ngày của một biến thể tại một chi nhánh, đã lấp các ngày không bán (qty = 0)."""
    sql = text(
        """
        SELECT date, qty FROM v_daily_sales
        WHERE branch_id = :b AND variant_id = :v AND date >= DATE_SUB(CURDATE(), INTERVAL :d DAY)
        ORDER BY date
        """
    )
    df = pd.read_sql(sql, get_engine(), params={"b": branch_id, "v": variant_id, "d": days})
    if df.empty:
        return df
    df["date"] = pd.to_datetime(df["date"])
    full = pd.date_range(df["date"].min(), pd.Timestamp.today().normalize(), freq="D")
    return df.set_index("date").reindex(full, fill_value=0).rename_axis("date").reset_index()
