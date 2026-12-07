import mongoose, { Schema, Document } from 'mongoose';

export interface IHealthRecord extends Document {
  id: string;
  animalId: string;
  farmId: string;
  recordedBy: string;
  temperatureC?: number;
  heartRateBpm?: number;
  respiratoryRate?: number;
  activityIndex?: number;
  weightKg?: number;
  bodyConditionScore?: number;
  foodIntakeKg?: number;
  waterIntakeLiters?: number;
  milkYieldLiters?: number;
  healthStatus: 'healthy' | 'observation' | 'critical';
  healthScore: number;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH';
  riskReasons: string[];
  observations: string;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const HealthRecordSchema = new Schema<IHealthRecord>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    recordedBy: { type: String, required: true },
    temperatureC: { type: Number },
    heartRateBpm: { type: Number },
    respiratoryRate: { type: Number },
    activityIndex: { type: Number },
    weightKg: { type: Number },
    bodyConditionScore: { type: Number, min: 1, max: 5 },
    foodIntakeKg: { type: Number },
    waterIntakeLiters: { type: Number },
    milkYieldLiters: { type: Number },
    healthStatus: { type: String, enum: ['healthy', 'observation', 'critical'], default: 'healthy' },
    healthScore: { type: Number, min: 0, max: 100, default: 90 },
    riskLevel: { type: String, enum: ['LOW', 'MODERATE', 'HIGH'], default: 'LOW' },
    riskReasons: { type: [String], default: [] },
    observations: { type: String, default: '' },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

HealthRecordSchema.index({ animalId: 1, recordedAt: -1 });

export interface IHealthScan extends Document {
  id: string;
  scanId: string;
  animalId: string;
  farmId: string;
  submittedBy: string;
  scanType: 'skin' | 'eye' | 'hoof' | 'udder' | 'wound' | 'general';
  imageUrl: string;
  detectedAbnormalities: string[];
  observedFeatures: string[];
  riskCategory: 'LOW' | 'MODERATE' | 'HIGH' | 'PENDING_CLINICAL_REVIEW';
  confidenceScore?: number | null;
  modelStatus: 'TRAINED_MODEL' | 'NO_TRAINED_MODEL_QUEUED_FOR_VET';
  modelVersion: string;
  suggestedNextAction: string;
  vetReviewRequired: boolean;
  status: 'PENDING_REVIEW' | 'UNDER_REVIEW' | 'REVIEWED' | 'CLEARED';
  reviewedBy?: string;
  vetNotes?: string;
  disclaimer: string;
  timestamp: Date;
}

const HealthScanSchema = new Schema<IHealthScan>(
  {
    id: { type: String, required: true, unique: true },
    scanId: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    submittedBy: { type: String, required: true },
    scanType: { type: String, enum: ['skin', 'eye', 'hoof', 'udder', 'wound', 'general'], required: true },
    imageUrl: { type: String, required: true },
    detectedAbnormalities: { type: [String], default: [] },
    observedFeatures: { type: [String], default: [] },
    riskCategory: {
      type: String,
      enum: ['LOW', 'MODERATE', 'HIGH', 'PENDING_CLINICAL_REVIEW'],
      default: 'PENDING_CLINICAL_REVIEW',
    },
    confidenceScore: { type: Number, default: null },
    modelStatus: {
      type: String,
      enum: ['TRAINED_MODEL', 'NO_TRAINED_MODEL_QUEUED_FOR_VET'],
      default: 'NO_TRAINED_MODEL_QUEUED_FOR_VET',
    },
    modelVersion: { type: String, default: 'unavailable' },
    suggestedNextAction: { type: String, required: true },
    vetReviewRequired: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['PENDING_REVIEW', 'UNDER_REVIEW', 'REVIEWED', 'CLEARED'],
      default: 'PENDING_REVIEW',
      index: true,
    },
    reviewedBy: { type: String },
    vetNotes: { type: String },
    disclaimer: {
      type: String,
      default:
        'AI health screening provides preliminary non-diagnostic indicators only and never replaces professional veterinary examination.',
    },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export interface IVaccination extends Document {
  id: string;
  animalId: string;
  farmId: string;
  vaccineName: string;
  species: string;
  administrationDate: string;
  nextDueDate: string;
  administeredBy: string;
  reviewedByVet?: string;
  scheduleNotes?: string;
  batchNumber: string;
  status: 'COMPLETED' | 'UPCOMING' | 'OVERDUE';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VaccinationSchema = new Schema<IVaccination>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    vaccineName: { type: String, required: true },
    species: { type: String, default: 'Cattle' },
    administrationDate: { type: String, required: true },
    nextDueDate: { type: String, required: true, index: true },
    administeredBy: { type: String, required: true },
    reviewedByVet: { type: String },
    scheduleNotes: { type: String },
    batchNumber: { type: String, required: true },
    status: { type: String, enum: ['COMPLETED', 'UPCOMING', 'OVERDUE'], default: 'COMPLETED', index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export interface IMedicalRecord extends Document {
  id: string;
  animalId: string;
  farmId: string;
  examinationDate: string;
  veterinarianId: string;
  veterinarianName: string;
  clinicalFindings: string;
  symptoms: string[];
  treatment: string;
  medication: string;
  prescriptionAttachmentUrl?: string;
  followUpDate?: string;
  notes?: string;
  auditTrail: { actorId: string; actorName: string; action: string; timestamp: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const MedicalRecordSchema = new Schema<IMedicalRecord>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    examinationDate: { type: String, required: true },
    veterinarianId: { type: String, required: true, index: true },
    veterinarianName: { type: String, required: true },
    clinicalFindings: { type: String, required: true },
    symptoms: { type: [String], default: [] },
    treatment: { type: String, required: true },
    medication: { type: String, default: '' },
    prescriptionAttachmentUrl: { type: String },
    followUpDate: { type: String },
    notes: { type: String, default: '' },
    auditTrail: [
      {
        actorId: String,
        actorName: String,
        action: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export type ConsultationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Consultation Scheduled'
  | 'Resolved'
  | 'Follow-up Required';

export interface IConsultation extends Document {
  id: string;
  animalId: string;
  farmId: string;
  farmerId: string;
  farmerName: string;
  veterinarianId: string;
  veterinarianName: string;
  consultationDate: string;
  reason: string;
  clinicalFindings: string;
  treatmentPlan: string;
  prescription: string;
  followUpDate?: string;
  status: ConsultationStatus;
  notes?: string;
  auditTrail: { actorId: string; actorName: string; action: string; timestamp: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const ConsultationSchema = new Schema<IConsultation>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    farmerId: { type: String, required: true },
    farmerName: { type: String, required: true },
    veterinarianId: { type: String, required: true, index: true },
    veterinarianName: { type: String, required: true },
    consultationDate: { type: String, required: true },
    reason: { type: String, default: 'Veterinary review requested' },
    clinicalFindings: { type: String, default: '' },
    treatmentPlan: { type: String, default: '' },
    prescription: { type: String, default: '' },
    followUpDate: { type: String },
    status: {
      type: String,
      enum: ['Pending', 'Under Review', 'Consultation Scheduled', 'Resolved', 'Follow-up Required'],
      default: 'Pending',
      index: true,
    },
    notes: { type: String, default: '' },
    auditTrail: [
      {
        actorId: String,
        actorName: String,
        action: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const HealthRecord =
  mongoose.models.HealthRecord || mongoose.model<IHealthRecord>('HealthRecord', HealthRecordSchema);
export const HealthScan =
  mongoose.models.HealthScan || mongoose.model<IHealthScan>('HealthScan', HealthScanSchema);
export const Vaccination =
  mongoose.models.Vaccination || mongoose.model<IVaccination>('Vaccination', VaccinationSchema);
export const MedicalRecord =
  mongoose.models.MedicalRecord || mongoose.model<IMedicalRecord>('MedicalRecord', MedicalRecordSchema);
export const Consultation =
  mongoose.models.Consultation || mongoose.model<IConsultation>('Consultation', ConsultationSchema);
