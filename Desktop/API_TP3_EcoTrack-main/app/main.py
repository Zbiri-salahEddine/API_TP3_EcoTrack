from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.database import engine, Base
from app.routers import auth, users, indicators, stats

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="EcoTrack API",
    description="Environmental indicators tracking API",
    version="1.0.0"
)

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

if FRONTEND_DIR.exists():
    app.mount(
        "/frontend",
        StaticFiles(directory=FRONTEND_DIR),
        name="frontend"
    )

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/users", tags=["Users"])
app.include_router(indicators.router, prefix="/indicators", tags=["Indicators"])
app.include_router(stats.router, prefix="/stats", tags=["Statistics"])

@app.get("/", include_in_schema=False)
def serve_frontend():
    index_file = FRONTEND_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {
        "message": "Welcome to EcoTrack API",
        "docs": "/docs",
        "version": "1.0.0"
    }


@app.get("/api-info")
def api_info():
    return {
        "message": "Welcome to EcoTrack API",
        "docs": "/docs",
        "version": "1.0.0",
        "frontend": "/"
    }

@app.get("/health")
def health_check():
    return {"status": "ok"}