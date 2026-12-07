import mongoose, { Schema, Document } from 'mongoose';

export interface IFarm extends Document {
  id: string;
  name: string;
  ownerId: string;
  location: string;
  address: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  geofenceBoundary: { latitude: number; longitude: number }[];
  defaultUnits: 'metric' | 'imperial';
  climateZone: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FarmSchema = new Schema<IFarm>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    ownerId: { type: String, required: true, index: true },
    location: { type: String, required: true },
    address: { type: String, default: '' },
    latitude: { type: Number, required: true, default: 22.3072 },
    longitude: { type: Number, required: true, default: 73.1812 },
    geofenceRadiusMeters: { type: Number, default: 500, min: 50, max: 50000 },
    geofenceBoundary: [
      {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
      },
    ],
    defaultUnits: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
    climateZone: { type: String, default: 'Semi-Arid Tropical' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface IAnimal extends Document {
  id: string;
  rfidTag: string;
  tagNumber: string;
  name: string;
  species: 'Cattle' | 'Buffalo' | 'Goat' | 'Sheep';
  breed: string;
  gender: 'Female' | 'Male';
  dateOfBirth?: string;
  ageMonths: number;
  weightKg: number;
  farmId: string;
  assignedVetId?: string;
  healthStatus: 'healthy' | 'observation' | 'critical';
  healthScore: number;
  milkYieldLitersPerDay: number;
  pregnancyStatus: string;
  vaccinationStatus: string;
  imageUrl?: string;
  location: {
    latitude: number;
    longitude: number;
    lastUpdated: string;
    pastureZone: string;
    xPercentage: number;
    yPercentage: number;
    dataSource: 'SENSOR' | 'SIMULATION' | 'MANUAL';
  };
  notes?: string;
  isArchived: boolean;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AnimalSchema = new Schema<IAnimal>(
  {
    id: { type: String, required: true, unique: true, index: true },
    rfidTag: { type: String, required: true, unique: true, index: true },
    tagNumber: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    species: { type: String, enum: ['Cattle', 'Buffalo', 'Goat', 'Sheep'], default: 'Cattle', index: true },
    breed: { type: String, required: true, trim: true, index: true },
    gender: { type: String, enum: ['Female', 'Male'], default: 'Female', index: true },
    dateOfBirth: { type: String },
    ageMonths: { type: Number, required: true, min: 0 },
    weightKg: { type: Number, required: true, min: 1 },
    farmId: { type: String, required: true, default: 'farm-alpha', index: true },
    assignedVetId: { type: String, index: true },
    healthStatus: { type: String, enum: ['healthy', 'observation', 'critical'], default: 'healthy', index: true },
    healthScore: { type: Number, default: 95, min: 0, max: 100 },
    milkYieldLitersPerDay: { type: Number, default: 0, min: 0 },
    pregnancyStatus: { type: String, default: 'Non-Pregnant' },
    vaccinationStatus: { type: String, default: 'Up to Date' },
    imageUrl: { type: String },
    location: {
      latitude: { type: Number, default: 22.3072 },
      longitude: { type: Number, default: 73.1812 },
      lastUpdated: { type: String, default: () => new Date().toISOString() },
      pastureZone: { type: String, default: 'North Paddock A' },
      xPercentage: { type: Number, default: 50, min: 0, max: 100 },
      yPercentage: { type: Number, default: 50, min: 0, max: 100 },
      dataSource: { type: String, enum: ['SENSOR', 'SIMULATION', 'MANUAL'], default: 'MANUAL' },
    },
    notes: { type: String, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date },
  },
  { timestamps: true }
);

AnimalSchema.index({ farmId: 1, tagNumber: 1 }, { unique: true });
AnimalSchema.index({ farmId: 1, isArchived: 1, healthStatus: 1 });

export interface IBreed extends Document {
  id: string;
  name: string;
  species: string;
  origin: string;
  physicalCharacteristics: string[];
  climateSuitability: string;
  typicalWeightRange: string;
  typicalMilkRange: string;
  heatTolerance: string;
  managementInfo: string;
  description: string;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BreedSchema = new Schema<IBreed>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, unique: true, trim: true, index: true },
    species: { type: String, default: 'Cattle' },
    origin: { type: String, required: true },
    physicalCharacteristics: { type: [String], default: [] },
    climateSuitability: { type: String, required: true },
    typicalWeightRange: { type: String, required: true },
    typicalMilkRange: { type: String, required: true },
    heatTolerance: { type: String, required: true },
    managementInfo: { type: String, required: true },
    description: { type: String, required: true },
    imageUrl: { type: String },
  },
  { timestamps: true }
);

export interface IBreedIdentification extends Document {
  id: string;
  analysisId: string;
  animalId?: string;
  farmId: string;
  imageUrl: string;
  predictedBreed: string;
  confidence: number;
  lowConfidenceWarning: boolean;
  alternatives: { name: string; confidence: number }[];
  features: { id?: string; label: string; description: string; xPercentage: number; yPercentage: number }[];
  gradCamUrl?: string;
  modelVersion: string;
  inferenceStatus: 'COMPLETED' | 'MODEL_UNAVAILABLE' | 'LOW_CONFIDENCE' | 'FAILED';
  processingTimeMs: number;
  characteristicsSnapshot?: {
    origin: string;
    averageWeight: string;
    milkProduction: string;
    heatTolerance: string;
    description: string;
    managementInfo?: string;
    climateSuitability?: string;
  };
  createdBy: string;
  timestamp: Date;
}

const BreedIdentificationSchema = new Schema<IBreedIdentification>(
  {
    id: { type: String, required: true, unique: true, index: true },
    analysisId: { type: String, required: true, unique: true },
    animalId: { type: String, index: true },
    farmId: { type: String, required: true, index: true },
    imageUrl: { type: String, required: true },
    predictedBreed: { type: String, required: true },
    confidence: { type: Number, required: true, min: 0, max: 100 },
    lowConfidenceWarning: { type: Boolean, default: false },
    alternatives: [{ name: { type: String }, confidence: { type: Number } }],
    features: [
      {
        id: { type: String },
        label: { type: String },
        description: { type: String },
        xPercentage: { type: Number },
        yPercentage: { type: Number },
      },
    ],
    gradCamUrl: { type: String },
    modelVersion: { type: String, required: true },
    inferenceStatus: {
      type: String,
      enum: ['COMPLETED', 'MODEL_UNAVAILABLE', 'LOW_CONFIDENCE', 'FAILED'],
      default: 'COMPLETED',
    },
    processingTimeMs: { type: Number, default: 0 },
    characteristicsSnapshot: {
      origin: String,
      averageWeight: String,
      milkProduction: String,
      heatTolerance: String,
      description: String,
      managementInfo: String,
      climateSuitability: String,
    },
    createdBy: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const Farm = mongoose.models.Farm || mongoose.model<IFarm>('Farm', FarmSchema);
export const Animal = mongoose.models.Animal || mongoose.model<IAnimal>('Animal', AnimalSchema);
export const Breed = mongoose.models.Breed || mongoose.model<IBreed>('Breed', BreedSchema);
export const BreedIdentification =
  mongoose.models.BreedIdentification ||
  mongoose.model<IBreedIdentification>('BreedIdentification', BreedIdentificationSchema);
