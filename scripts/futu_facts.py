import json
import os
import signal
import sys
from datetime import date, timedelta

from futu import AuType, KLType, OpenQuoteContext, RET_OK


def fail(message):
    print(json.dumps({"ok": False, "error": message}))
    sys.stdout.flush()
    os._exit(0)


def as_float(value, default=0.0):
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def as_int(value, default=0):
    try:
        if value is None:
            return default
        return int(float(value))
    except (TypeError, ValueError):
        return default


def get_value(row, names, default=None):
    for name in names:
        if name in row and row[name] is not None:
            return row[name]
    return default


def main():
    signal.signal(signal.SIGALRM, lambda _signum, _frame: fail("futu_timeout"))
    signal.alarm(12)

    symbol = sys.argv[1]
    host = sys.argv[2]
    port = int(sys.argv[3])

    ctx = OpenQuoteContext(host=host, port=port)
    try:
        ret, snapshot_df = ctx.get_market_snapshot([symbol])
        if ret != RET_OK or snapshot_df.empty:
            fail(f"snapshot_unavailable:{snapshot_df}")

        snapshot = snapshot_df.iloc[0].to_dict()

        start = (date.today() - timedelta(days=370)).isoformat()
        end = date.today().isoformat()
        ret, kline_df, _ = ctx.request_history_kline(
            symbol,
            start=start,
            end=end,
            ktype=KLType.K_DAY,
            autype=AuType.QFQ,
            max_count=1000,
        )
        if ret != RET_OK or kline_df.empty:
            fail(f"kline_unavailable:{kline_df}")

        kline = []
        for row in kline_df.to_dict(orient="records"):
            time_key = str(get_value(row, ["time_key", "date"], ""))[:10]
            kline.append(
                {
                    "date": time_key,
                    "open": as_float(get_value(row, ["open"])),
                    "high": as_float(get_value(row, ["high"])),
                    "low": as_float(get_value(row, ["low"])),
                    "close": as_float(get_value(row, ["close"])),
                    "volume": as_int(get_value(row, ["volume"])),
                }
            )

        payload = {
            "ok": True,
            "quote": {
                "name": str(get_value(snapshot, ["stock_name", "name"], "")),
                "last_price": as_float(get_value(snapshot, ["last_price", "cur_price"])),
                "change_pct": as_float(get_value(snapshot, ["change_rate", "change_pct"])),
                "volume": as_int(get_value(snapshot, ["volume"])),
                "turnover": as_float(get_value(snapshot, ["turnover"])),
                "quote_updated_at": str(get_value(snapshot, ["update_time", "data_date"], "")),
            },
            "kline_1y": kline,
        }
        print(json.dumps(payload, ensure_ascii=False))
    except Exception as exc:
        fail(f"futu_error:{exc}")
    finally:
        ctx.close()


if __name__ == "__main__":
    main()
