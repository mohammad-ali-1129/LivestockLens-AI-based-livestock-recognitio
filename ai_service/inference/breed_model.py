import json
import os
import time
from pathlib import Path
from typing import Dict, Any, Optional, List
import numpy as np
from PIL import Image

from breed_knowledge import get_breed_info
from inference.vision_utils import encode_heatmap_overlay_data_url

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_BREED_WEIGHTS = Path(os.getenv("BREED_MODEL_PATH", str(MODELS_DIR / "breed_classifier.pt")))
DEFAULT_BREED_META = Path(os.getenv("BREED_META_PATH", str(MODELS_DIR / "breed_classifier_meta.json")))


class BreedClassifierService:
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
        if not DEFAULT_BREED_WEIGHTS.exists() or not DEFAULT_BREED_META.exists():
            self.available = False
            self.load_error = (
                f"Trained breed model weights not found at '{DEFAULT_BREED_WEIGHTS}'. "
                "Run ai_service/train_breed_model.py on a labeled livestock breed dataset to enable live neural inference."
            )
            return

        try:
            import torch
            import torchvision.models as tv_models

            meta = json.loads(DEFAULT_BREED_META.read_text(encoding="utf-8"))
            self.arch = meta.get("arch", "resnet50")
            self.class_names = meta.get("classes", [])
            self.model_version = meta.get("modelVersion", f"{self.arch}-livestock-v1")
            self.input_size = int(meta.get("inputSize", 224))

            if not self.class_names:
                raise ValueError("Metadata missing class names.")

            num_classes = len(self.class_names)
            if self.arch == "resnet50":
                model = tv_models.resnet50(weights=None)
                model.fc = torch.nn.Linear(model.fc.in_features, num_classes)
            elif self.arch == "efficientnet_b0":
                model = tv_models.efficientnet_b0(weights=None)
                model.classifier[1] = torch.nn.Linear(model.classifier[1].in_features, num_classes)
            elif self.arch == "mobilenet_v3_large":
                model = tv_models.mobilenet_v3_large(weights=None)
                model.classifier[3] = torch.nn.Linear(model.classifier[3].in_features, num_classes)
            elif self.arch == "vit_b_16":
                model = tv_models.vit_b_16(weights=None)
                model.heads.head = torch.nn.Linear(model.heads.head.in_features, num_classes)
            else:
                raise ValueError(f"Unsupported architecture: {self.arch}")

            state = torch.load(DEFAULT_BREED_WEIGHTS, map_location="cpu", weights_only=True)
            model.load_state_dict(state)
            model.eval()
            self.model = model
            self.available = True
            self.load_error = None
        except Exception as exc:
            self.available = False
            self.model = None
            self.load_error = f"Failed to load breed model weights: {exc}"

    def _get_target_conv_layer(self):
        if self.model is None:
            return None
        if self.arch == "resnet50":
            return self.model.layer4[-1]
        if self.arch in ("efficientnet_b0", "mobilenet_v3_large"):
            return self.model.features[-1]
        return None

    def predict(self, pil_img: Image.Image, bgr_img: np.ndarray, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        started = time.perf_counter()

        if not self.available or self.model is None:
            elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
            return {
                "modelAvailable": False,
                "inferenceStatus": "MODEL_UNAVAILABLE",
                "modelVersion": "unavailable",
                "processingTimeMs": elapsed_ms,
                "message": self.load_error,
                "imageTelemetry": telemetry,
                "predictedBreed": None,
                "confidence": None,
                "lowConfidenceWarning": False,
                "alternatives": [],
                "features": [],
                "characteristics": None,
                "gradCamDataUrl": None,
            }

        import torch
        from torchvision import transforms

        preprocess = transforms.Compose([
            transforms.Resize((self.input_size, self.input_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])
        tensor = preprocess(pil_img).unsqueeze(0)

        # Hook for Grad-CAM if CNN backbone
        activations = []
        gradients = []
        target_layer = self._get_target_conv_layer()
        fwd_handle = None
        bwd_handle = None

        if target_layer is not None:
            fwd_handle = target_layer.register_forward_hook(lambda _m, _i, out: activations.append(out))
            bwd_handle = target_layer.register_full_backward_hook(lambda _m, _gi, go: gradients.append(go[0]))

        tensor.requires_grad_(target_layer is not None)
        logits = self.model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
        top_idx = int(torch.argmax(probs).item())

        grad_cam_url = None
        if target_layer is not None and activations and fwd_handle and bwd_handle:
            self.model.zero_grad()
            logits[0, top_idx].backward()
            if gradients:
                act = activations[0][0].detach().numpy()
                grad = gradients[0][0].detach().numpy()
                weights = np.mean(grad, axis=(1, 2))
                cam = np.zeros(act.shape[1:], dtype=np.float32)
                for i, w in enumerate(weights):
                    cam += w * act[i]
                cam = np.maximum(cam, 0)
                if np.max(cam) > 0:
                    cam = cam / np.max(cam)
                grad_cam_url = encode_heatmap_overlay_data_url(bgr_img, cam)
            fwd_handle.remove()
            bwd_handle.remove()

        sorted_indices = torch.argsort(probs, descending=True).tolist()
        predicted_name = self.class_names[top_idx]
        confidence = round(float(probs[top_idx].item()) * 100.0, 2)
        low_confidence = confidence < 70.0

        alternatives = [
            {
                "name": self.class_names[idx],
                "confidence": round(float(probs[idx].item()) * 100.0, 2),
            }
            for idx in sorted_indices[1:5]
        ]

        info = get_breed_info(predicted_name)
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)

        return {
            "modelAvailable": True,
            "inferenceStatus": "LOW_CONFIDENCE" if low_confidence else "COMPLETED",
            "modelVersion": self.model_version,
            "processingTimeMs": elapsed_ms,
            "message": (
                "Low prediction confidence (<70%). Consider recapturing a clearer side-profile image."
                if low_confidence
                else "Breed classification completed via trained PyTorch vision model."
            ),
            "imageTelemetry": telemetry,
            "predictedBreed": predicted_name.upper(),
            "confidence": confidence,
            "lowConfidenceWarning": low_confidence,
            "alternatives": alternatives,
            "features": [
                {
                    "id": f"feat-{i+1}",
                    "label": trait.split(" ")[0].upper(),
                    "description": trait,
                    "xPercentage": 30 + (i * 15) % 50,
                    "yPercentage": 28 + (i * 14) % 45,
                }
                for i, trait in enumerate(info.get("physicalCharacteristics", [])[:4])
            ],
            "characteristics": {
                "origin": info["origin"],
                "averageWeight": info["typicalWeightRange"],
                "milkProduction": info["typicalMilkRange"],
                "heatTolerance": info["heatTolerance"],
                "description": info["description"],
                "climateSuitability": info["climateSuitability"],
                "managementInfo": info["managementInfo"],
            },
            "gradCamDataUrl": grad_cam_url,
        }
