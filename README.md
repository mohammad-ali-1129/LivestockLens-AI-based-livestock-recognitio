# AI Livestock Intelligence Platform

**Tagline:** SEE. UNDERSTAND. PROTECT.

An enterprise-grade, full-stack AI-powered livestock management, computer vision breed identification, health risk intelligence, veterinary consultation, dairy analytics, and IoT/GPS farm monitoring platform.

---

## 1. Project Overview

The **AI Livestock Intelligence Platform** unifies:
- **React 19 + TypeScript + Vite + Tailwind CSS + Recharts** frontend preserving a dark-navy glassmorphism UI.
- **Node.js + Express 5 + TypeScript + MongoDB (Mongoose) + Socket.IO** backend with HTTP-only session cookies, CSRF double-submit protection, Google Identity Services ID token verification, RBAC, and farm-ownership isolation.
- **Python FastAPI + PyTorch + OpenCV** computer vision microservice for modular breed classification (with Grad-CAM heatmap generation) and separate visual health-screening pipelines.

---

## 2. Core Features

- **Authentication & Security:** Official Google Sign-In (`google-auth-library` ID token verification), email/password registration & login (`bcryptjs`), forgot/reset password, HTTP-only JWT cookies, DB-backed `Session` management & revocation, CSRF protection, rate limiting, and Helmet headers.
- **Role-Based Access Control (RBAC):** Strict server-side & route-level enforcement for `FARMER`, `VETERINARIAN`, and `ADMIN` roles with cross-farm isolation.
- **Dashboard & 2D Farm Map:** Real-time KPIs, interactive 2D aerial farm map with GPS coordinates & source labels (`SENSOR` / `SIMULATION` / `MANUAL`), live AI activity feed via Socket.IO, and Recharts analytics.
- **Animal Management (`/animals`, `/animals/:id`):** Grid & table views, multi-filter search, sorting, pagination, image uploads, archive & delete with confirmation, CSV export, and 10-section animal detail profiles.
- **AI Breed Identification (`/breed-identification`):** File upload, live browser camera capture, sample images, FastAPI + PyTorch inference, Grad-CAM heatmap toggle, low-confidence warning (<70%), breed comparison, history persistence, and honest `MODEL_UNAVAILABLE` state when weights are not yet trained.
- **Health, Disease Screening & Risk Engine (`/health`):** Species-aware rule-based Risk Engine (`LOW` / `MODERATE` / `HIGH`) with transparent explanations, separate visual health-screening queue routed to licensed veterinarians, and herd vaccination management.
- **AI Insights (`/ai-insights`):** Evidence-backed insights computed directly from MongoDB telemetry, milk yields, vaccinations, and ML screenings (`RULE_BASED` vs `ML_MODEL`).
- **Alerts & Notifications (`/alerts`):** Real-time Socket.IO alerts, severity & category filtering, duplicate prevention (`dedupeKey`), mark read / mark all read, archive, permanent delete, and user notification preferences.
- **Milk Production (`/milk-production`):** Daily, weekly, and monthly tracking, animal yield comparison, >=25% baseline drop anomaly warnings, and CSV export.
- **IoT Sensors & GPS Geofencing (`/api/sensors/*`):** Authenticated device ingestion (`X-Sensor-Api-Key`), duplicate `eventId` protection, strict separation of `SENSOR` vs `SIMULATION`, Haversine geofence breach detection, and dev-only simulator.
- **Veterinarian Portal (`/veterinarian`):** Role-restricted portal for reviewing pending health screenings, managing consultations (`Pending` -> `Resolved`), logging clinical findings, prescriptions, and medical records with audit trails.
- **Reports & Settings (`/reports`, `/settings`):** 10 filterable live database reports with real CSV (`json2csv`) and branded PDF (`jspdf`) exports, plus persisted profile, farm geofence, notification, AI, system, and session settings.

---

## 3. Architecture

```text
React + Vite Frontend (Port 5173)
   ├── HTTP-only Cookie + CSRF / Bearer JWT
   ├── Socket.IO Real-Time Client
   ▼
Node.js + Express + TypeScript API (Port 5000)
   ├── MongoDB + Mongoose (17 Collections + Indexes)
   ├── Cloudinary / Local Upload Storage
   ├── Risk Engine, Insights Engine, Alert Dedupe, PDF/CSV Generators
   ▼
Python FastAPI Vision Microservice (Port 8000)
   ├── OpenCV Image Validation & Quality Telemetry
   ├── PyTorch Breed Classifier (ResNet50 / EfficientNet-B0 / MobileNetV3 / ViT) + Grad-CAM
   └── Separate PyTorch Visual Health Screening Pipeline
```

---

## 4. Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Recharts, Lucide React, `@react-oauth/google`, `socket.io-client`
- **Backend:** Node.js, Express 5, TypeScript, Mongoose, Socket.IO, `google-auth-library`, `bcryptjs`, `jsonwebtoken`, `zod`, `helmet`, `express-rate-limit`, `cookie-parser`, `multer`, `cloudinary`, `json2csv`, `jspdf`
- **Database:** MongoDB (local or MongoDB Atlas)
- **AI Microservice:** Python 3.12, FastAPI, Uvicorn, PyTorch, Torchvision, OpenCV (`opencv-python-headless`), Pillow, NumPy
- **Testing:** Vitest, Supertest, FastAPI `TestClient`

---

## 5. Folder Structure

```text
ai-livestock-main/
├── ai_service/                  # Python FastAPI computer vision service & training scripts
│   ├── inference/               # Breed & separate health screening services + OpenCV utils
│   ├── main.py                  # FastAPI endpoints (/health, /api/v1/predict-breed, /api/v1/screen-health)
│   ├── train_breed_model.py     # PyTorch breed transfer-learning script
│   ├── train_health_model.py    # Separate PyTorch health-screening training script
│   ├── DATASET_REQUIREMENTS.md  # Dataset layout & training guide
│   └── test_ai_service.py       # FastAPI verification tests
├── public/images/               # Static sample livestock & aerial map assets
├── server/                      # Node.js + Express + TypeScript backend
│   ├── config/                  # env, MongoDB connection, Cloudinary/local storage
│   ├── middleware/              # JWT+DB session auth, RBAC, CSRF, multer upload, rate limit, zod validation
│   ├── models/                  # 17 Mongoose schemas (Users, Sessions, Farms, Animals, Breeds, Health, etc.)
│   ├── routes/                  # Modular REST API routers
│   ├── services/                # Auth, AI HTTP client, Risk Engine, Insights Engine, Alerts, Socket.IO
│   ├── utils/                   # Error handler, Haversine geo math, audit logging
│   ├── validators/              # Zod request schemas
│   ├── app.ts                   # Express app factory
│   ├── index.ts                 # Server + Socket.IO entrypoint
│   └── seed.ts                  # Development-only seed script
├── src/                         # React + TypeScript frontend
│   ├── components/              # Layout, Sidebar, Header, ProtectedRoute, Dashboard & Breed panels
│   ├── context/                 # AuthContext (session, farm switcher, unread alerts, Socket.IO)
│   ├── pages/                   # Login, Dashboard, Animals, AnimalDetail, BreedID, Health, Insights, Alerts, Milk, Vet, Reports, Settings
│   ├── services/                # Centralized Axios apiClient, authService, breedService, socketClient
│   └── types/                   # Shared TypeScript interfaces
├── tests/                       # Vitest + Supertest integration test suite
├── .env.example                 # Environment variable template (no secrets)
├── PROJECT_AUDIT.md             # Initial repository audit
└── PROJECT_COMPLETION_REPORT.md # Final implementation & verification report
```

---

## 6. Installation & Setup

### Prerequisites
- Node.js v20+ (`v22.13.1` verified)
- MongoDB 7+ / 8+ (`mongod` local or MongoDB Atlas URI)
- Python 3.11+ (`3.12.1` verified)

### 7. Frontend & Backend Setup
```bash
npm install
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, GOOGLE_CLIENT_ID, etc.
```

### 8. MongoDB Setup & Dev Seeding
Start MongoDB locally (or set `MONGODB_URI` to MongoDB Atlas), then seed development demo records:
```bash
npm run seed
```
Seeded dev accounts (password `Demo@1234`):
- **Farmer:** `dr.sharma@agrotech.ai`
- **Veterinarian:** `vet.rao@agrotech.ai`
- **Admin (Local Dev Only):** `admin@agrotech.ai`

### 9. Google Cloud Authentication Setup
1. In Google Cloud Console -> APIs & Services -> Credentials, create an **OAuth 2.0 Client ID** (Web application).
2. Add Authorized JavaScript origins: `http://localhost:5173` (and your production frontend origin).
3. Set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the same Client ID in `.env`.
   *(ID-token verification via `google-auth-library` does not require exposing a client secret in frontend code.)*

### 10. Cloudinary Setup
Create a free Cloudinary account and set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env`. When placeholder values are present in local development, uploads automatically fall back to local `uploads/` storage served at `/uploads/*`.

### 11. Python AI Service Setup & Model Training
```bash
python -m venv ai_service/venv
# Windows:
ai_service\venv\Scripts\pip install -r ai_service/requirements.txt
# Run FastAPI service:
npm run dev:ai
```
To train real breed or health-screening models, see [ai_service/DATASET_REQUIREMENTS.md](file:///c:/Users/Asus/Downloads/ai-livestock-main/ai_service/DATASET_REQUIREMENTS.md):
```bash
python ai_service/train_breed_model.py --data-dir datasets/breeds --arch efficientnet_b0 --output ai_service/models/breed_classifier.pt
python ai_service/train_health_model.py --data-dir datasets/health --arch efficientnet_b0 --output ai_service/models/health_screening.pt
```

### 12. Running Full Stack
- Terminal 1 (Python AI): `npm run dev:ai`
- Terminal 2 (Backend + Frontend): `npm run dev`

---

## 13. Environment Variables

See [.env.example](file:///c:/Users/Asus/Downloads/ai-livestock-main/.env.example) for the complete list:
`PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SESSION_TTL_HOURS`, `GOOGLE_CLIENT_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `SENSOR_API_KEY`, `VITE_API_BASE_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_CLIENT_ID`.

---

## 14. Key API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `PUT /api/auth/change-password`, `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`
- **Users & Farms:** `GET /api/users`, `PUT /api/users/:id`, `GET /api/users/veterinarians`, `GET /api/farms`, `POST /api/farms`, `PUT /api/farms/:id`, `GET /api/farms/dashboard/summary`
- **Animals:** `GET /api/animals`, `GET /api/animals/export/csv`, `GET /api/animals/:id`, `POST /api/animals`, `POST /api/animals/:id/image`, `PUT /api/animals/:id`, `POST /api/animals/:id/archive`, `DELETE /api/animals/:id`
- **AI Breed & Health:** `GET /api/breed-identification/status`, `GET /api/breed-identification/breeds`, `POST /api/breed-identification`, `GET /api/breed-identification/history`, `POST /api/breed-identification/:id/link-animal`, `GET /api/health`, `POST /api/health/records`, `POST /api/health/screen`, `GET /api/health/scans`, `PUT /api/health/scans/:id/review`, `GET /api/health/timeline/:animalId`
- **Vaccinations & Medical:** `GET/POST/PUT /api/vaccinations`, `GET /api/vaccinations/export/csv`, `GET/POST/PUT /api/medical-records`, `POST /api/medical-records/:id/prescription`
- **Milk, Insights, Alerts, Sensors, Vet, Reports, Settings:** `/api/milk-production`, `/api/ai-insights`, `/api/alerts`, `/api/sensors/readings`, `/api/sensors/animals/:animalId`, `/api/sensors/latest/:animalId`, `/api/sensors/simulate`, `/api/veterinarian`, `/api/reports/data`, `/api/reports/export/csv`, `/api/reports/export/pdf`, `/api/settings`

---

## 15. Database Models (17 Collections)

`User`, `Session`, `NotificationPreference`, `AuditLog`, `Farm`, `Animal`, `Breed`, `BreedIdentification`, `HealthRecord`, `HealthScan`, `Vaccination`, `MedicalRecord`, `Consultation`, `MilkProduction`, `SensorReading`, `Alert`, `AIInsight`.

---

## 16. Testing

```bash
npm run build            # TypeScript + Vite production build
npm run typecheck:server # Backend TypeScript verification
npm run lint             # Oxlint check
npm test                 # Vitest + Supertest integration suite (15 tests against MongoDB)
ai_service\venv\Scripts\python.exe ai_service\test_ai_service.py  # FastAPI vision tests
```

---

## 17. Deployment

- **Frontend:** Deploy `dist/` to **Vercel** (`npm run build`), setting `VITE_API_BASE_URL`, `VITE_SOCKET_URL`, and `VITE_GOOGLE_CLIENT_ID`.
- **Backend:** Deploy Node.js Express server (`tsx server/index.ts` or compiled JS) to **Render** / Railway with `NODE_ENV=production`, `CLIENT_URL`, `MONGODB_URI` (MongoDB Atlas), `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `CLOUDINARY_*`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `SENSOR_API_KEY`.
- **AI Service:** Deploy `ai_service/` (`uvicorn main:app --host 0.0.0.0 --port $PORT`) on a Python-capable host with trained `.pt` weights mounted or bundled.

---

## 18. Known Limitations

1. **Pre-trained Model Weights Not Included:** The repository ships the full PyTorch training scripts and modular FastAPI inference + Grad-CAM pipeline, but no proprietary `.pt` checkpoint weights or labeled dataset are bundled. Until weights are trained via `train_breed_model.py` / `train_health_model.py`, the AI endpoints honestly report `MODEL_UNAVAILABLE` / queue health screenings for veterinarian review without fabricating predictions.
2. **External Credentials Required for Live 3rd-Party Services:** Live Google Sign-In requires a real `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID`, and cloud media storage requires `CLOUDINARY_*` keys (local `/uploads` fallback is active in development).
3. **Email Delivery:** Password reset tokens and notification digests are stored in MongoDB; in production, connect an SMTP/transactional email provider (e.g., Resend/SendGrid) in `server/services/authService.ts` and `alertService.ts`.
4. **Hardware IoT/GPS Devices:** Without physical LoRaWAN/BLE/GPS ear-tag hardware posting to `POST /api/sensors/readings`, location and telemetry records come from the explicitly labeled `SIMULATION` endpoint.
