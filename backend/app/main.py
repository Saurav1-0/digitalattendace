from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .config import settings
from .database import engine, Base
from .routers import colleges, students, sessions, reports

# Ensure local storage directories exist before mounting static files
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.ENROLLMENT_DIR.mkdir(parents=True, exist_ok=True)
settings.SESSIONS_DIR.mkdir(parents=True, exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Automatically create tables (SQLite / PostgreSQL) with safety guard
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as e:
        print(f"[Database Warning] Startup create_all failed: {e}")
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan,
    description="Automated Digital Attendance System for Colleges using YuNet and SFace with Multi-Face Registration."
)

# CORS configuration: Allow localhost, Vercel deployments, and custom production domains
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

if getattr(settings, "CORS_ORIGINS", None):
    for domain in settings.CORS_ORIGINS.split(","):
        cleaned = domain.strip()
        if cleaned and cleaned not in origins:
            origins.append(cleaned)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https?://.*(digitalattendance\.online|cloud\.run|vercel\.app|localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount local storage as static files (for previewing annotated results & portraits)
app.mount("/static", StaticFiles(directory=str(settings.STORAGE_DIR)), name="static")

# Mount Routers
app.include_router(colleges.router, prefix=settings.API_V1_STR)
app.include_router(students.router, prefix=settings.API_V1_STR)
app.include_router(sessions.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs_url": "/docs"
    }

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.get("/health")
def healthcheck():
    return {"status": "healthy"}
