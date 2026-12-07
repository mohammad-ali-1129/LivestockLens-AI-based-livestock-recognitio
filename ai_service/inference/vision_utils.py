import base64
import io
from typing import Tuple, Dict, Any
import cv2
import numpy as np
from PIL import Image


def decode_and_validate_image(image_bytes: bytes) -> Tuple[Image.Image, np.ndarray, Dict[str, Any]]:
    """Validates image bytes, decodes RGB PIL image + BGR OpenCV array, and computes quality metrics."""
    if not image_bytes or len(image_bytes) < 64:
        raise ValueError("Empty or corrupted image payload.")

    try:
        pil_img = Image.open(io.BytesIO(image_bytes))
        pil_img.verify()
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception as exc:
        raise ValueError(f"Unsupported or unreadable image file: {exc}") from exc

    width, height = pil_img.size
    if width < 64 or height < 64:
        raise ValueError(f"Image resolution ({width}x{height}) is too small. Minimum 64x64 required.")

    rgb_np = np.array(pil_img)
    bgr_np = cv2.cvtColor(rgb_np, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr_np, cv2.COLOR_BGR2GRAY)

    # Laplacian variance measures sharpness/focus
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))

    quality_flags = []
    if sharpness < 25.0:
        quality_flags.append("LOW_SHARPNESS_BLURRY")
    if brightness < 35.0:
        quality_flags.append("UNDEREXPOSED_DARK")
    elif brightness > 235.0:
        quality_flags.append("OVEREXPOSED_BRIGHT")

    telemetry = {
        "width": width,
        "height": height,
        "sharpnessScore": round(sharpness, 2),
        "meanBrightness": round(brightness, 2),
        "contrastStd": round(contrast, 2),
        "qualityFlags": quality_flags,
    }
    return pil_img, bgr_np, telemetry


def encode_heatmap_overlay_data_url(bgr_img: np.ndarray, cam_map: np.ndarray) -> str:
    """Overlays a normalized [0,1] Grad-CAM attention map onto the image and returns a base64 PNG data URL."""
    h, w = bgr_img.shape[:2]
    cam_resized = cv2.resize(cam_map, (w, h))
    cam_uint8 = np.uint8(255 * np.clip(cam_resized, 0.0, 1.0))
    heatmap = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
    overlay = cv2.addWeighted(bgr_img, 0.62, heatmap, 0.38, 0)
    ok, buf = cv2.imencode(".png", overlay)
    if not ok:
        return ""
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"
