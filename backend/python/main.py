from fastapi import FastAPI
from routes.translation_routes import router as translation_router

app = FastAPI(title="VYBE Python Service", version="1.0.0")

@app.get("/health")
def health():
    return {"status": "ok"}

app.include_router(translation_router)
