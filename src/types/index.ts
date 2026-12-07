export type UserRole = 'FARMER' | 'VETERINARIAN' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  farmId: string;
  assignedFarmIds?: string[];
  farmName?: string;
  profileImage?: string;
  avatarUrl?: string;
  authProvider?: 'email' | 'google' | 'both';
  isEmailVerified?: boolean;
  aiPreferences?: {
    preferredModel: string;
    confidenceThreshold: number;
    showGradCam: boolean;
  };
  systemPreferences?: {
    dateFormat: string;
    measurementUnits: 'metric' | 'imperial';
    language: string;
    theme: 'dark' | 'midnight';
  };
}

export interface Farm {
  id: string;
  name: string;
  ownerId: string;
  location: string;
  address?: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  defaultUnits?: 'metric' | 'imperial';
  climateZone?: string;
}

export type AnimalStatus = 'healthy' | 'observation' | 'critical';

export interface Animal {
  id: string;
  rfidTag: string;
  tagNumber: string;
  name?: string;
  species?: 'Cattle' | 'Buffalo' | 'Goat' | 'Sheep';
  breed: string;
  gender?: 'Female' | 'Male';
  dateOfBirth?: string;
  ageMonths: number;
  weightKg: number;
  farmId?: string;
  healthScore: number;
  status: AnimalStatus;
  healthStatus?: AnimalStatus;
  lastChecked: string;
  pastureZone: string;
  milkYieldLitersPerDay: number;
  pregnancyStatus?: string;
  vaccinationStatus?: string;
  imageUrl?: string;
  notes?: string;
  isArchived?: boolean;
  dataSource?: 'SENSOR' | 'SIMULATION' | 'MANUAL';
  latitude?: number;
  longitude?: number;
  coordinates: {
    xPercentage: number;
    yPercentage: number;
  };
}

export type ActivityType =
  | 'breed_complete'
  | 'health_updated'
  | 'animal_added'
  | 'vaccination'
  | 'abnormal_activity';

export interface AIActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  animalId: string;
  timestamp: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
}

export interface FeatureAnnotation {
  id?: string;
  label: string;
  description: string;
  xPercentage: number;
  yPercentage: number;
}

export interface BreedAlternative {
  name: string;
  confidence: number;
}

export interface BreedCharacteristics {
  origin: string;
  averageWeight: string;
  milkProduction: string;
  heatTolerance: string;
  description: string;
  climateSuitability?: string;
  managementInfo?: string;
}

export interface BreedAnalysisResult {
  id?: string;
  analysisId?: string;
  animalId?: string;
  modelAvailable: boolean;
  inferenceStatus: 'COMPLETED' | 'MODEL_UNAVAILABLE' | 'LOW_CONFIDENCE' | 'FAILED';
  message?: string;
  identifiedBreed: string | null;
  confidence: number | null;
  lowConfidenceWarning?: boolean;
  alternatives: BreedAlternative[];
  featureAnnotations: FeatureAnnotation[];
  characteristics: BreedCharacteristics | null;
  analyzedImageUrl: string;
  gradCamDataUrl?: string | null;
  modelVersion?: string;
  processingTimeMs?: number;
  imageTelemetry?: {
    width: number;
    height: number;
    sharpnessScore: number;
    meanBrightness: number;
    contrastStd: number;
    qualityFlags: string[];
  };
  timestamp: string;
}

export interface KpiMetrics {
  totalAnimals: number;
  totalAnimalsTrend: string;
  healthyCount: number;
  healthyPercentage: number;
  observationCount: number;
  observationPercentage: number;
  criticalCount: number;
  criticalPercentage: number;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  category?: string;
}
