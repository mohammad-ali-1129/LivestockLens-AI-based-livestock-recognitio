from pathlib import Path
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_healthcheck():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ONLINE"
    assert body["breedModel"]["available"] is False
    assert body["healthScreeningModel"]["available"] is False


def test_predict_breed_honest_model_unavailable_and_real_cv_telemetry():
    sample_path = Path(__file__).resolve().parent.parent / "public" / "images" / "cow_gir.jpg"
    with sample_path.open("rb") as f:
        res = client.post(
            "/api/v1/predict-breed",
            headers={"x-api-key": "dev-ai-service-key"},
            files={"file": ("cow_gir.jpg", f, "image/jpeg")},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["modelAvailable"] is False
    assert body["inferenceStatus"] == "MODEL_UNAVAILABLE"
    assert body["predictedBreed"] is None
    assert body["imageTelemetry"]["width"] > 64
    assert body["imageTelemetry"]["height"] > 64


def test_predict_breed_rejects_corrupted_image():
    res = client.post(
        "/api/v1/predict-breed",
        headers={"x-api-key": "dev-ai-service-key"},
        files={"file": ("bad.jpg", b"not_an_image_payload_at_all_1234567890", "image/jpeg")},
    )
    assert res.status_code == 400


def test_screen_health_queues_when_no_model():
    sample_path = Path(__file__).resolve().parent.parent / "public" / "images" / "cow_sahiwal.jpg"
    with sample_path.open("rb") as f:
        res = client.post(
            "/api/v1/screen-health",
            headers={"x-api-key": "dev-ai-service-key"},
            data={"scan_type": "skin"},
            files={"file": ("cow_sahiwal.jpg", f, "image/jpeg")},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["modelAvailable"] is False
    assert body["modelStatus"] == "NO_TRAINED_MODEL_QUEUED_FOR_VET"
    assert body["confidenceScore"] is None
    assert body["vetReviewRequired"] is True


if __name__ == "__main__":
    test_healthcheck()
    test_predict_breed_honest_model_unavailable_and_real_cv_telemetry()
    test_predict_breed_rejects_corrupted_image()
    test_screen_health_queues_when_no_model()
    print("ALL_FASTAPI_AI_TESTS_PASSED")
