import socket
import logging
import urllib.request
import json
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from .config import settings

logger = logging.getLogger("uvicorn.error")

# Fallback DNS resolution for networks (e.g. college/campus Wi-Fi) whose local DNS server refuses neon.tech
_NEON_FALLBACK_IPS = ["13.251.17.193", "3.0.167.45", "18.138.49.39"]
_cached_neon_ips: list[str] = []
_orig_getaddrinfo = socket.getaddrinfo

def _resolve_via_doh(hostname: str) -> list[str]:
    global _cached_neon_ips
    if _cached_neon_ips:
        return _cached_neon_ips
    try:
        url = f"https://dns.google/resolve?name={hostname}&type=A"
        req = urllib.request.Request(url, headers={"User-Agent": "digital-attendance-backend"})
        with urllib.request.urlopen(req, timeout=3) as resp:
            data = json.loads(resp.read().decode())
            answers = [
                ans["data"] for ans in data.get("Answer", [])
                if ans.get("type") == 1
            ]
            if answers:
                _cached_neon_ips = answers
                return _cached_neon_ips
    except Exception:
        pass
    _cached_neon_ips = _NEON_FALLBACK_IPS
    return _cached_neon_ips

def _safe_getaddrinfo(host, port, *args, **kwargs):
    try:
        return _orig_getaddrinfo(host, port, *args, **kwargs)
    except socket.gaierror as e:
        if isinstance(host, str) and "neon.tech" in host:
            logger.warning("Local DNS resolution for '%s' failed. Resolving via secure fallback...", host)
            ips = _resolve_via_doh(host)
            for ip in ips:
                try:
                    return _orig_getaddrinfo(ip, port, *args, **kwargs)
                except Exception:
                    continue
        raise e

socket.getaddrinfo = _safe_getaddrinfo

# Handle SQLite vs PostgreSQL connection differences
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
