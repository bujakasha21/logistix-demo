from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, admin_reports, analytics, carrier, carriers, cron, me, messages, notifications, offers, reports, requests, reviews, stats, tracking, trips

app = FastAPI(title="LogistiX API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(me.router)
app.include_router(carrier.router)
app.include_router(trips.router)
app.include_router(carriers.router)
app.include_router(requests.router)
# After requests: /requests/{id} must not shadow /requests/mine, /open, /nearby
app.include_router(offers.router)
app.include_router(messages.router)
app.include_router(tracking.router)
app.include_router(reviews.router)
app.include_router(analytics.router)
app.include_router(stats.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(admin.router)
app.include_router(admin_reports.router)
app.include_router(cron.router)


@app.get("/health")
def health():
    return {"status": "ok"}
