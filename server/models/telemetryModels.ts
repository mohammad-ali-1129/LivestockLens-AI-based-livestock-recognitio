import mongoose, { Schema, Document } from 'mongoose';

export interface IMilkProduction extends Document {
  id: string;
  animalId: string;
  farmId: string;
  date: string;
  morningYieldLiters: number;
  eveningYieldLiters: number;
  totalYieldLiters: number;
  fatPercentage: number;
  baselineAverageLiters?: number;
  variancePercent?: number;
  anomalyDetected: boolean;
  anomalyReason?: string;
  notes?: string;
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const MilkProductionSchema = new Schema<IMilkProduction>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    morningYieldLiters: { type: Number, required: true, min: 0 },
    eveningYieldLiters: { type: Number, required: true, min: 0 },
    totalYieldLiters: { type: Number, required: true, min: 0 },
    fatPercentage: { type: Number, default: 4.2, min: 0, max: 15 },
    baselineAverageLiters: { type: Number },
    variancePercent: { type: Number },
    anomalyDetected: { type: Boolean, default: false, index: true },
    anomalyReason: { type: String },
    notes: { type: String },
    recordedBy: { type: String, required: true },
  },
  { timestamps: true }
);

MilkProductionSchema.index({ farmId: 1, date: -1 });
MilkProductionSchema.index({ animalId: 1, date: -1 });

export type SensorMetric =
  | 'temperature'
  | 'heart_rate'
  | 'activity'
  | 'weight'
  | 'food_intake'
  | 'water_intake'
  | 'gps';

export interface ISensorReading extends Document {
  id: string;
  animalId: string;
  farmId: string;
  sensorId: string;
  eventId?: string;
  metric: SensorMetric;
  value: number;
  unit: string;
  latitude?: number;
  longitude?: number;
  timestamp: Date;
  dataSource: 'SENSOR' | 'SIMULATION';
  quality: 'GOOD' | 'FAIR' | 'POOR';
}

const SensorReadingSchema = new Schema<ISensorReading>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    sensorId: { type: String, required: true, index: true },
    eventId: { type: String, unique: true, sparse: true },
    metric: {
      type: String,
      enum: ['temperature', 'heart_rate', 'activity', 'weight', 'food_intake', 'water_intake', 'gps'],
      required: true,
      index: true,
    },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    latitude: { type: Number },
    longitude: { type: Number },
    timestamp: { type: Date, default: Date.now, index: true },
    dataSource: { type: String, enum: ['SENSOR', 'SIMULATION'], required: true, index: true },
    quality: { type: String, enum: ['GOOD', 'FAIR', 'POOR'], default: 'GOOD' },
  },
  { timestamps: true }
);

SensorReadingSchema.index({ animalId: 1, metric: 1, timestamp: -1 });

export type AlertCategory =
  | 'health_warning'
  | 'critical_health'
  | 'temperature_anomaly'
  | 'activity_anomaly'
  | 'vaccination_reminder'
  | 'milk_anomaly'
  | 'geofence_violation'
  | 'vet_followup'
  | 'ai_completed';

export interface IAlert extends Document {
  id: string;
  animalId: string;
  farmId: string;
  sourceType?: string;
  sourceId?: string;
  category: AlertCategory;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  dedupeKey?: string;
  read: boolean;
  archived: boolean;
  timestamp: Date;
}

const AlertSchema = new Schema<IAlert>(
  {
    id: { type: String, required: true, unique: true },
    animalId: { type: String, required: true, index: true },
    farmId: { type: String, required: true, index: true },
    sourceType: { type: String },
    sourceId: { type: String },
    category: {
      type: String,
      enum: [
        'health_warning',
        'critical_health',
        'temperature_anomaly',
        'activity_anomaly',
        'vaccination_reminder',
        'milk_anomaly',
        'geofence_violation',
        'vet_followup',
        'ai_completed',
      ],
      default: 'health_warning',
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    severity: { type: String, enum: ['INFO', 'WARNING', 'CRITICAL'], default: 'INFO', index: true },
    dedupeKey: { type: String, index: true },
    read: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export interface IAIInsight extends Document {
  id: string;
  farmId: string;
  animalId?: string;
  title: string;
  category: string;
  description: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  supportingData: string;
  recommendedNextAction: string;
  insightSource: 'RULE_BASED' | 'ML_MODEL';
  createdAt: Date;
}

const AIInsightSchema = new Schema<IAIInsight>(
  {
    id: { type: String, required: true, unique: true },
    farmId: { type: String, required: true, index: true },
    animalId: { type: String, index: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    severity: { type: String, enum: ['INFO', 'WARNING', 'CRITICAL'], default: 'INFO' },
    supportingData: { type: String, required: true },
    recommendedNextAction: { type: String, required: true },
    insightSource: { type: String, enum: ['RULE_BASED', 'ML_MODEL'], default: 'RULE_BASED' },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const MilkProduction =
  mongoose.models.MilkProduction || mongoose.model<IMilkProduction>('MilkProduction', MilkProductionSchema);
export const SensorReading =
  mongoose.models.SensorReading || mongoose.model<ISensorReading>('SensorReading', SensorReadingSchema);
export const Alert = mongoose.models.Alert || mongoose.model<IAlert>('Alert', AlertSchema);
export const AIInsight =
  mongoose.models.AIInsight || mongoose.model<IAIInsight>('AIInsight', AIInsightSchema);
