import pandas as pd

from app.forecasting import backtest, mape, moving_average, suggest_order_qty


def test_moving_average_flat():
    s = pd.Series([10.0] * 30)
    assert moving_average(s, 3) == [10.0, 10.0, 10.0]


def test_moving_average_empty():
    assert moving_average(pd.Series([], dtype=float), 2) == [0.0, 0.0]


def test_mape_ignores_zero_actuals():
    assert mape([0, 10], [5, 5]) == 50.0
    assert mape([0, 0], [1, 1]) is None


def test_backtest_perfect_on_constant_series():
    r = backtest(pd.Series([5.0] * 60), moving_average)
    assert r["mape"] == 0.0 and r["rmse"] == 0.0 and r["n"] > 0


def test_suggest_order_qty_never_negative():
    assert suggest_order_qty([2.0] * 14, on_hand=100, reserved=0, lead_time_days=7) == 0.0
    assert suggest_order_qty([2.0] * 14, on_hand=5, reserved=1, lead_time_days=7) == 16.0  # 2*10 - 4
