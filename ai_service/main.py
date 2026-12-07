import os
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from breed_knowledge import BREED_KNOWLEDGE
from inference.breed_model import BreedClassifierService
from inference.health_model import HealthScreeningService
from inference.vision_utils import decode_and_validate_image

API_KEY = os.getenv("AI_SERVICE_API_KEY", "dev-ai-service-key")

app = FastAPI(
    title="AI Livestock Intelligence Computer Vision Service",
    version="1.0.0",
    description="Modular FastAPI + PyTorch + OpenCV inference service for breed identification and preliminary health screening.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("CLIENT_URL", "http://localhost:5173"), "http://localhost:5000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

breed_service = BreedClassifierService()
health_service = HealthScreeningService()


def _verify_api_key(x_api_key: str | None) -> None:
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid AI service API key.")


@app.get("/health")
def healthcheck():
    return {
        "status": "ONLINE",
        "service": "ai-livestock-vision-fastapi",
        "breedModel": {
            "available": breed_service.available,
            "version": breed_service.model_version,
            "classes": breed_service.class_names,
            "message": breed_service.load_error,
        },
        "healthScreeningModel": {
            "available": health_service.available,
            "version": health_service.model_version,
            "classes": health_service.class_names,
            "message": health_service.load_error,
        },
    }


@app.get("/api/v1/breeds")
def list_breed_knowledge():
    return {"breeds": list(BREED_KNOWLEDGE.values())}


@app.post("/api/v1/predict-breed")
async def predict_breed(
    file: UploadFile = File(...),
    x_api_key: str | None = Header(default=None),
):
    _verify_api_key(x_api_key)
    raw = await file.read()
    try:
        pil_img, bgr_img, telemetry = decode_and_validate_image(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return breed_service.predict(pil_img, bgr_img, telemetry)


@app.post("/api/v1/screen-health")
async def screen_health(
    file: UploadFile = File(...),
    scan_type: str = Form(default="skin"),
    x_api_key: str | None = Header(default=None),
):
    _verify_api_key(x_api_key)
    if scan_type not in {"skin", "eye", "hoof", "udder", "wound", "general"}:
        raise HTTPException(status_code=400, detail="Invalid scan_type.")

    raw = await file.read()
    try:
        pil_img, bgr_img, telemetry = decode_and_validate_image(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return health_service.screen(pil_img, bgr_img, scan_type, telemetry)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=int(os.getenv("AI_PORT", "8000")), reload=False)
