import json
import os
import time
from pathlib import Path
from typing import Dict, Any, Optional, List
import numpy as np
from PIL import Image

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_HEALTH_WEIGHTS = Path(os.getenv("HEALTH_MODEL_PATH", str(MODELS_DIR / "health_screening.pt")))
DEFAULT_HEALTH_META = Path(os.getenv("HEALTH_META_PATH", str(MODELS_DIR / "health_screening_meta.json")))


class HealthScreeningService:
    """
    Separate visual health-screening model service.
    Never reuses the breed classifier for disease screening.
    If no validated health model weights exist, performs real image quality/ROI telemetry
    and queues the submission for veterinary clinical review without fabricating a diagnosis.
    """

    def __init__(self):
        self.model = None
        self.arch = None
        self.class_names: List[str] = []
        self.model_version = "unavailable"
        self.input_size = 224
        self.available = False
        self.load_error: Optional[str] = None
        self._load_model()

    def _load_model(self) -> None:
        if not DEFAULT_HEALTH_WEIGHTS.exists() or not DEFAULT_HEALTH_META.exists():
            self.available = False
            self.load_error = (
                f"No validated health-screening model weights found at '{DEFAULT_HEALTH_WEIGHTS}'. "
                "Image will be stored with visual telemetry and queued for licensed veterinarian review."
            )
            return

        try:
            import torch
            import torchvision.models as tv_models

            meta = json.loads(DEFAULT_HEALTH_META.read_text(encoding="utf-8"))
            self.arch = meta.get("arch", "efficientnet_b0")
            self.class_names = meta.get("classes", [])
            self.model_version = meta.get("modelVersion", f"{self.arch}-health-screen-v1")
            self.input_size = int(meta.get("inputSize", 224))

            if not self.class_names:
                raise ValueError("Health metadata missing class names.")

            num_classes = len(self.class_names)
            if self.arch == "efficientnet_b0":
                model = tv_models.efficientnet_b0(weights=None)
                model.classifier[1] = torch.nn.Linear(model.classifier[1].in_features, num_classes)
            elif self.arch == "resnet50":
                model = tv_models.resnet50(weights=None)
                model.fc = torch.nn.Linear(model.fc.in_features, num_classes)
            else:
                raise ValueError(f"Unsupported health model architecture: {self.arch}")

            state = torch.load(DEFAULT_HEALTH_WEIGHTS, map_location="cpu", weights_only=True)
            model.load_state_dict(state)
            model.eval()
            self.model = model
            self.available = True
            self.load_error = None
        except Exception as exc:
            self.available = False
            self.model = None
            self.load_error = f"Failed to load health-screening model: {exc}"

    def screen(
        self,
        pil_img: Image.Image,
        bgr_img: np.ndarray,
        scan_type: str,
        telemetry: Dict[str, Any],
    ) -> Dict[str, Any]:
        started = time.perf_counter()

        # Real OpenCV visual inspection metrics (image-level telemetry only, NOT a diagnosis)
        hsv = __import__("cv2").cvtColor(bgr_img, __import__("cv2").COLOR_BGR2HSV)
        mean_sat = round(float(np.mean(hsv[:, :, 1])), 2)
        observed_features = [
            f"Image resolution {telemetry['width']}x{telemetry['height']} px verified",
            f"Focus sharpness index: {telemetry['sharpnessScore']}",
            f"Mean color saturation: {mean_sat}",
        ]
        if telemetry.get("qualityFlags"):
            observed_features.append(f"Capture quality flags: {', '.join(telemetry['qualityFlags'])}")

        if not self.available or self.model is None:
            elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
            return {
                "modelAvailable": False,
                "modelStatus": "NO_TRAINED_MODEL_QUEUED_FOR_VET",
                "modelVersion": "unavailable",
                "processingTimeMs": elapsed_ms,
                "scanType": scan_type,
                "detectedAbnormalities": [],
                "observedFeatures": observed_features,
                "riskCategory": "PENDING_CLINICAL_REVIEW",
                "confidenceScore": None,
                "suggestedNextAction": (
                    f"Visual {scan_type} submission stored. Automated disease model is not loaded; "
                    "routed to attending veterinarian queue for clinical examination."
                ),
                "vetReviewRequired": True,
                "message": self.load_error,
                "disclaimer": (
                    "AI screening is not a veterinary diagnosis. No automated medication or dosage is prescribed."
                ),
            }

        import torch
        from torchvision import transforms

        preprocess = transforms.Compose([
            transforms.Resize((self.input_size, self.input_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])
        tensor = preprocess(pil_img).unsqueeze(0)
        with torch.no_grad():
            logits = self.model(tensor)
            probs = torch.softmax(logits, dim=1)[0]
            top_idx = int(torch.argmax(probs).item())

        top_label = self.class_names[top_idx]
        confidence = round(float(probs[top_idx].item()) * 100.0, 2)
        is_normal = "normal" in top_label.lower() or "healthy" in top_label.lower()

        risk_category = "LOW" if is_normal else ("HIGH" if confidence >= 80.0 else "MODERATE")
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)

        return {
            "modelAvailable": True,
            "modelStatus": "TRAINED_MODEL",
            "modelVersion": self.model_version,
            "processingTimeMs": elapsed_ms,
            "scanType": scan_type,
            "detectedAbnormalities": [] if is_normal else [f"Screening candidate: {top_label}"],
            "observedFeatures": observed_features,
            "riskCategory": risk_category,
            "confidenceScore": confidence,
            "suggestedNextAction": (
                "No visual screening flags detected; continue routine herd observation."
                if is_normal
                else f"Preliminary visual screening flagged '{top_label}' ({scan_type}). Schedule clinical inspection by a veterinarian."
            ),
            "vetReviewRequired": not is_normal or confidence < 75.0,
            "message": "Preliminary visual screening completed.",
            "disclaimer": (
                "AI screening provides preliminary risk indicators only and must not replace professional veterinary diagnosis."
            ),
        }
