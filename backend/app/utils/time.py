from datetime import datetime, date, timezone, timedelta

# India Standard Time (IST = UTC + 05:30, no DST)
IST = timezone(timedelta(hours=5, minutes=30))


def now_ist() -> datetime:
    """
    Returns the current local time in India (IST, UTC+05:30) as a naive datetime
    for consistent PostgreSQL/SQLite storage without UTC drift.
    """
    return datetime.now(IST).replace(tzinfo=None)


def today_ist() -> date:
    """
    Returns the current local calendar date in India (IST, UTC+05:30).
    """
    return datetime.now(IST).date()
