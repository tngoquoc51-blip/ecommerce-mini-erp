from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from . import db
from .config import settings
from .forecasting import backtest, moving_average, suggest_order_qty

app = FastAPI(title="Mini ERP AI Service", version="0.1.0")


def require_key(x_internal_key: str = Header(default="")) -> None:
    """Chỉ Laravel (biết khóa nội bộ) được gọi. Nếu chưa cấu hình khóa thì từ chối hết để an toàn."""
    if not settings.internal_api_key or x_internal_key != settings.internal_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
def health() -> dict:
    """Không cần khóa. Kiểm tra service sống và đọc được DB."""
    try:
        with db.get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok", "db": True}
    except Exception:  # noqa: BLE001 - chỉ báo trạng thái
        return {"status": "degraded", "db": False}


class ForecastRequest(BaseModel):
    branch_id: int
    variant_id: int
    horizon_days: int = Field(default=14, ge=1, le=90)
    lead_time_days: int = Field(default=7, ge=0, le=90)


class ForecastResponse(BaseModel):
    model: str
    daily: list[float]
    suggested_order_qty: float
    backtest_mape: float | None
    backtest_rmse: float
    history_days: int


@app.post("/v1/forecast", response_model=ForecastResponse, dependencies=[Depends(require_key)])
def forecast(req: ForecastRequest) -> ForecastResponse:
    """Dự báo nhu cầu + gợi ý số lượng đặt hàng. AI chỉ ĐỀ XUẤT: Laravel tạo PO nháp, người duyệt."""
    df = db.daily_sales(req.branch_id, req.variant_id)
    if df.empty or len(df) < 14:
        raise HTTPException(status_code=422, detail="Chưa đủ dữ liệu bán hàng (cần tối thiểu 14 ngày).")

    series = df["qty"].astype(float)
    daily = moving_average(series, req.horizon_days)
    score = backtest(series, moving_average)

    with db.get_engine().connect() as conn:
        row = conn.execute(
            text("SELECT on_hand, reserved FROM v_stock_levels WHERE branch_id = :b AND variant_id = :v"),
            {"b": req.branch_id, "v": req.variant_id},
        ).first()
    on_hand, reserved = (float(row[0]), float(row[1])) if row else (0.0, 0.0)

    return ForecastResponse(
        model="moving_average",
        daily=daily,
        suggested_order_qty=suggest_order_qty(daily, on_hand, reserved, req.lead_time_days),
        backtest_mape=score["mape"],
        backtest_rmse=score["rmse"],
        history_days=len(series),
    )
