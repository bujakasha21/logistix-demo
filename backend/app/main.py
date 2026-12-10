from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import me, requests, stats

app = FastAPI(title="LogistiX API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(me.router)
app.include_router(requests.router)
app.include_router(stats.router)


@app.get("/health")
def health():
    return {"status": "ok"}
