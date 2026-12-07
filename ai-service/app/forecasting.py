"""Dự báo nhu cầu. Hàm thuần (không đụng DB) để dễ kiểm thử và so sánh mô hình trong khóa luận.

Baseline: trung bình trượt. Khi đã có đủ dữ liệu, thêm Prophet / XGBoost vào đây với cùng chữ ký
hàm rồi so sánh MAPE/RMSE bằng `backtest`.
"""
from __future__ import annotations

import math
from typing import Callable

import pandas as pd

Forecaster = Callable[[pd.Series, int], list[float]]


def moving_average(history: pd.Series, horizon: int, window: int = 14) -> list[float]:
    """Dự báo mỗi ngày tương lai = trung bình `window` ngày gần nhất."""
    if history.empty:
        return [0.0] * horizon
    level = float(history.tail(window).mean())
    return [round(level, 3)] * horizon


def mape(actual: list[float], predicted: list[float]) -> float | None:
    """Sai số phần trăm tuyệt đối trung bình; bỏ qua các ngày thực tế = 0. None nếu không tính được."""
    pairs = [(a, p) for a, p in zip(actual, predicted) if a != 0]
    if not pairs:
        return None
    return sum(abs(a - p) / abs(a) for a, p in pairs) / len(pairs) * 100


def rmse(actual: list[float], predicted: list[float]) -> float:
    if not actual:
        return 0.0
    return math.sqrt(sum((a - p) ** 2 for a, p in zip(actual, predicted)) / len(actual))


def backtest(series: pd.Series, forecaster: Forecaster, horizon: int = 7, folds: int = 4) -> dict:
    """Đánh giá bằng cách lùi thời gian: huấn luyện trên quá khứ, dự báo `horizon` ngày kế, so với thực tế."""
    actuals: list[float] = []
    preds: list[float] = []
    for k in range(folds, 0, -1):
        cut = len(series) - k * horizon
        if cut < horizon:
            continue
        train, test = series.iloc[:cut], series.iloc[cut : cut + horizon]
        preds.extend(forecaster(train, len(test)))
        actuals.extend(test.tolist())
    return {"mape": mape(actuals, preds), "rmse": rmse(actuals, preds), "n": len(actuals)}


def suggest_order_qty(
    forecast_per_day: list[float], on_hand: float, reserved: float, lead_time_days: int, safety_days: int = 3
) -> float:
    """Số lượng nên đặt = nhu cầu trong (lead time + tồn an toàn) - tồn khả dụng. Không âm."""
    horizon = lead_time_days + safety_days
    need = sum(forecast_per_day[:horizon])
    return max(0.0, round(need - (on_hand - reserved), 3))
