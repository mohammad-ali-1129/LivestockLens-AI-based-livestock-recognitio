export interface SpeciesVitalsThresholds {
  tempNormalMin: number;
  tempNormalMax: number;
  tempCriticalHigh: number;
  tempCriticalLow: number;
  hrNormalMin: number;
  hrNormalMax: number;
  hrCriticalHigh: number;
  rrNormalMin: number;
  rrNormalMax: number;
  minActivityIndex: number;
  minBcs: number;
  maxBcs: number;
}

const SPECIES_THRESHOLDS: Record<string, SpeciesVitalsThresholds> = {
  Cattle: {
    tempNormalMin: 38.0,
    tempNormalMax: 39.2,
    tempCriticalHigh: 39.7,
    tempCriticalLow: 37.2,
    hrNormalMin: 48,
    hrNormalMax: 84,
    hrCriticalHigh: 100,
    rrNormalMin: 15,
    rrNormalMax: 35,
    minActivityIndex: 60,
    minBcs: 2.25,
    maxBcs: 4.5,
  },
  Buffalo: {
    tempNormalMin: 37.8,
    tempNormalMax: 39.0,
    tempCriticalHigh: 39.6,
    tempCriticalLow: 37.0,
    hrNormalMin: 40,
    hrNormalMax: 75,
    hrCriticalHigh: 92,
    rrNormalMin: 14,
    rrNormalMax: 32,
    minActivityIndex: 55,
    minBcs: 2.5,
    maxBcs: 4.5,
  },
  Goat: {
    tempNormalMin: 38.5,
    tempNormalMax: 39.7,
    tempCriticalHigh: 40.3,
    tempCriticalLow: 37.8,
    hrNormalMin: 70,
    hrNormalMax: 95,
    hrCriticalHigh: 115,
    rrNormalMin: 15,
    rrNormalMax: 30,
    minActivityIndex: 60,
    minBcs: 2.0,
    maxBcs: 4.5,
  },
  Sheep: {
    tempNormalMin: 38.3,
    tempNormalMax: 39.9,
    tempCriticalHigh: 40.5,
    tempCriticalLow: 37.8,
    hrNormalMin: 70,
    hrNormalMax: 90,
    hrCriticalHigh: 110,
    rrNormalMin: 16,
    rrNormalMax: 34,
    minActivityIndex: 60,
    minBcs: 2.0,
    maxBcs: 4.5,
  },
};

export interface HealthMeasurementInput {
  species?: string;
  temperatureC?: number;
  heartRateBpm?: number;
  respiratoryRate?: number;
  activityIndex?: number;
  bodyConditionScore?: number;
  milkYieldLiters?: number;
  milkBaselineLiters?: number;
}

export interface RiskEvaluationResult {
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH';
  healthStatus: 'healthy' | 'observation' | 'critical';
  healthScore: number;
  reasons: string[];
  thresholdsUsed: SpeciesVitalsThresholds;
}

export function evaluateAnimalHealthRisk(input: HealthMeasurementInput): RiskEvaluationResult {
  const species = input.species && SPECIES_THRESHOLDS[input.species] ? input.species : 'Cattle';
  const t = SPECIES_THRESHOLDS[species];
  const reasons: string[] = [];
  let severityPoints = 0;

  if (typeof input.temperatureC === 'number') {
    if (input.temperatureC >= t.tempCriticalHigh) {
      severityPoints += 3;
      reasons.push(
        `Pyrexia alert: body temperature ${input.temperatureC}°C exceeds ${species} critical threshold (>=${t.tempCriticalHigh}°C).`
      );
    } else if (input.temperatureC > t.tempNormalMax) {
      severityPoints += 1;
      reasons.push(
        `Mildly elevated temperature ${input.temperatureC}°C above ${species} normal upper bound (${t.tempNormalMax}°C).`
      );
    } else if (input.temperatureC <= t.tempCriticalLow) {
      severityPoints += 3;
      reasons.push(
        `Hypothermia risk: temperature ${input.temperatureC}°C below ${species} critical threshold (<=${t.tempCriticalLow}°C).`
      );
    } else if (input.temperatureC < t.tempNormalMin) {
      severityPoints += 1;
      reasons.push(
        `Below-normal temperature ${input.temperatureC}°C (<${t.tempNormalMin}°C for ${species}).`
      );
    }
  }

  if (typeof input.heartRateBpm === 'number') {
    if (input.heartRateBpm >= t.hrCriticalHigh) {
      severityPoints += 2;
      reasons.push(
        `Tachycardia alert: heart rate ${input.heartRateBpm} BPM exceeds ${species} critical bound (${t.hrCriticalHigh} BPM).`
      );
    } else if (input.heartRateBpm > t.hrNormalMax || input.heartRateBpm < t.hrNormalMin) {
      severityPoints += 1;
      reasons.push(
        `Heart rate ${input.heartRateBpm} BPM outside ${species} normal range (${t.hrNormalMin}-${t.hrNormalMax} BPM).`
      );
    }
  }

  if (typeof input.respiratoryRate === 'number') {
    if (input.respiratoryRate > t.rrNormalMax * 1.35) {
      severityPoints += 2;
      reasons.push(`Elevated respiratory rate (${input.respiratoryRate} breaths/min) indicating potential respiratory or heat stress.`);
    } else if (input.respiratoryRate > t.rrNormalMax || input.respiratoryRate < t.rrNormalMin) {
      severityPoints += 1;
      reasons.push(`Respiratory rate (${input.respiratoryRate}/min) outside ${species} baseline (${t.rrNormalMin}-${t.rrNormalMax}/min).`);
    }
  }

  if (typeof input.activityIndex === 'number' && input.activityIndex < t.minActivityIndex) {
    severityPoints += input.activityIndex < 40 ? 2 : 1;
    reasons.push(
      `Reduced activity index (${input.activityIndex}/100) below ${species} minimum baseline (${t.minActivityIndex}).`
    );
  }

  if (typeof input.bodyConditionScore === 'number') {
    if (input.bodyConditionScore < t.minBcs) {
      severityPoints += 1;
      reasons.push(`Low body condition score (${input.bodyConditionScore}/5.0) below ${species} target (${t.minBcs}).`);
    } else if (input.bodyConditionScore > t.maxBcs) {
      severityPoints += 1;
      reasons.push(`Over-conditioned BCS (${input.bodyConditionScore}/5.0) above ${species} target (${t.maxBcs}).`);
    }
  }

  if (
    typeof input.milkYieldLiters === 'number' &&
    typeof input.milkBaselineLiters === 'number' &&
    input.milkBaselineLiters > 0
  ) {
    const dropPct = ((input.milkBaselineLiters - input.milkYieldLiters) / input.milkBaselineLiters) * 100;
    if (dropPct >= 25) {
      severityPoints += 1;
      reasons.push(
        `Milk yield (${input.milkYieldLiters} L) dropped ${dropPct.toFixed(1)}% vs recent baseline (${input.milkBaselineLiters.toFixed(1)} L); monitor intake and udder health.`
      );
    }
  }

  if (reasons.length === 0) {
    reasons.push(`All measured parameters are within expected ${species} physiological ranges.`);
  }

  let riskLevel: 'LOW' | 'MODERATE' | 'HIGH' = 'LOW';
  let healthStatus: 'healthy' | 'observation' | 'critical' = 'healthy';
  if (severityPoints >= 3) {
    riskLevel = 'HIGH';
    healthStatus = 'critical';
  } else if (severityPoints >= 1) {
    riskLevel = 'MODERATE';
    healthStatus = 'observation';
  }

  const healthScore = Math.max(25, Math.min(100, 98 - severityPoints * 12));

  return {
    riskLevel,
    healthStatus,
    healthScore,
    reasons,
    thresholdsUsed: t,
  };
}
