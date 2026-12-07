# Livestock Computer Vision Dataset & Training Guide

## 1. Model Architecture Evaluation

The `ai_service` supports four backbone architectures via `torchvision.models`:

| Architecture | Params | Inference Speed | Best For |
|---|---|---|---|
| **EfficientNet-B0** | ~5.3M | Fast | Edge/cloud balance, fine-grained coat & horn textures |
| **ResNet-50** | ~25.6M | Medium | Strong baseline for multi-angle dairy cattle breeds |
| **MobileNetV3-Large** | ~5.4M | Very Fast | Low-latency barn camera / CPU inference |
| **ViT-B/16** | ~86M | Heavy (GPU recommended) | Large datasets (>10,000 labeled images) |

**Recommended Default:** `efficientnet_b0` or `resnet50` for CPU/GPU production balance.

---

## 2. Dataset Directory Structure

### A. Breed Classification Dataset
Organize images in standard `ImageFolder` layout:
```text
datasets/breeds/
  train/
    Gir/
    Sahiwal/
    Red_Sindhi/
    Holstein_Friesian/
    Tharparkar/
    Kankrej/
    Jersey/
    Murrah_Buffalo/
  val/
    Gir/
    Sahiwal/
    ...
```
Recommended minimum: **200+ diverse images per breed** (varying lighting, side profile, head/horns, indoors/outdoors).

### B. Separate Health Screening Dataset
Health screening uses a **completely separate model** (never reuse the breed classifier):
```text
datasets/health/
  train/
    normal_healthy/
    skin_lesion_candidate/
    eye_inflammation_candidate/
    hoof_abnormality_candidate/
    udder_swelling_candidate/
    wound_trauma/
  val/
    ...
```

---

## 3. Training Commands

```bash
cd ai_service
python train_breed_model.py --data-dir ../datasets/breeds --arch resnet50 --epochs 20 --output models/breed_classifier.pt
python train_health_model.py --data-dir ../datasets/health --arch efficientnet_b0 --epochs 20 --output models/health_screening.pt
```

Once trained weights (`breed_classifier.pt` / `health_screening.pt`) and metadata JSON files are present in `ai_service/models/`, restart the FastAPI service and live PyTorch inference + Grad-CAM heatmaps will activate automatically. Without trained weights, the service honestly reports `MODEL_UNAVAILABLE` and never fabricates predictions.
