import {
  Animal,
  AIInsight,
  BreedIdentification,
  HealthScan,
  MilkProduction,
  SensorReading,
  Vaccination,
} from '../models';

/**
 * Generates deterministic, evidence-backed insights strictly from MongoDB records.
 * Clearly distinguishes RULE_BASED analytics from ML_MODEL outputs.
 */
export async function generateInsightsForFarm(farmScope: string | string[]) {
  const farmFilter = Array.isArray(farmScope) ? { farmId: { $in: farmScope } } : { farmId: farmScope };
  const primaryFarmId = Array.isArray(farmScope) ? farmScope[0] || 'farm-alpha' : farmScope;

  const [animals, vaccinations, milkLogs, scans, breedScans, sensorReadings] = await Promise.all([
    Animal.find({ ...farmFilter, isArchived: false }),
    Vaccination.find({ ...farmFilter }),
    MilkProduction.find({ ...farmFilter }).sort({ date: -1 }).limit(100),
    HealthScan.find({ ...farmFilter }).sort({ timestamp: -1 }).limit(30),
    BreedIdentification.find({ ...farmFilter }).sort({ timestamp: -1 }).limit(30),
    SensorReading.find({ ...farmFilter }).sort({ timestamp: -1 }).limit(100),
  ]);

  const insights: Array<{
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
    createdAt: string;
  }> = [];

  // 1. Critical / Observation Herd Health Trend
  const criticalAnimals = animals.filter((a) => a.healthStatus === 'critical');
  const observationAnimals = animals.filter((a) => a.healthStatus === 'observation');
  if (criticalAnimals.length > 0) {
    insights.push({
      id: `ins-crit-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: criticalAnimals[0].tagNumber,
      title: `${criticalAnimals.length} Critical Health Case(s) Active`,
      category: 'Herd Health Trends',
      description: `${criticalAnimals.map((a) => a.tagNumber).join(', ')} currently flagged as critical with average health score ${Math.round(
        criticalAnimals.reduce((s, a) => s + a.healthScore, 0) / criticalAnimals.length
      )}%.`,
      severity: 'CRITICAL',
      supportingData: `Database count: ${criticalAnimals.length} critical, ${observationAnimals.length} observation out of ${animals.length} active animals.`,
      recommendedNextAction: 'Prioritize veterinarian consultation and isolate flagged animals if symptomatic.',
      insightSource: 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  }

  // 2. Activity Anomalies from real SensorReading records
  const lowActivityReadings = sensorReadings.filter((r) => r.metric === 'activity' && r.value < 60);
  if (lowActivityReadings.length > 0) {
    const affectedIds = [...new Set(lowActivityReadings.map((r) => r.animalId))];
    insights.push({
      id: `ins-act-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: affectedIds[0],
      title: 'Activity Decreased Below Baseline',
      category: 'Activity Anomalies',
      description: `${affectedIds.length} animal(s) recorded activity readings below the 60/100 baseline (${affectedIds.slice(0, 5).join(', ')}).`,
      severity: 'WARNING',
      supportingData: `${lowActivityReadings.length} low-activity telemetry events (${lowActivityReadings[0].dataSource} source).`,
      recommendedNextAction: 'Verify hydration, feed trough access, and inspect animals for lameness or lethargy.',
      insightSource: 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  }

  // 3. Milk Production Anomaly Insights (from recorded logs)
  const anomalyMilkLogs = milkLogs.filter((m) => m.anomalyDetected);
  if (anomalyMilkLogs.length > 0) {
    const affectedTags = [...new Set(anomalyMilkLogs.map((m) => m.animalId))];
    insights.push({
      id: `ins-milk-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: affectedTags[0],
      title: 'Milk Production Below Recent Baseline',
      category: 'Milk Production Trends',
      description: `Recorded milk yield dropped significantly below recent baseline for ${affectedTags.slice(0, 5).join(', ')}. Note: Yield changes alone do not diagnose a specific disease.`,
      severity: 'WARNING',
      supportingData: `${anomalyMilkLogs.length} anomalous milk yield record(s) out of ${milkLogs.length} recent logs.`,
      recommendedNextAction: 'Review nutrition intake, water availability, and schedule clinical udder/wellness check if drop persists.',
      insightSource: 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  } else if (milkLogs.length > 0) {
    const avgYield = milkLogs.reduce((s, m) => s + m.totalYieldLiters, 0) / milkLogs.length;
    insights.push({
      id: `ins-milk-ok-${primaryFarmId}`,
      farmId: primaryFarmId,
      title: 'Milk Production Tracking Within Baseline',
      category: 'Milk Production Trends',
      description: `Recent ${milkLogs.length} milk log(s) average ${avgYield.toFixed(1)} L per animal per day with no severe drop anomalies.`,
      severity: 'INFO',
      supportingData: `Aggregated from ${milkLogs.length} database MilkProduction records.`,
      recommendedNextAction: 'Continue daily morning/evening yield logging.',
      insightSource: 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  }

  // 4. Vaccination Compliance
  const todayStr = new Date().toISOString().split('T')[0];
  const soonDate = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  const overdueOrDueSoon = vaccinations.filter(
    (v) => v.status === 'OVERDUE' || (v.status === 'UPCOMING' && v.nextDueDate <= soonDate) || (v.nextDueDate && v.nextDueDate <= soonDate && v.status !== 'COMPLETED')
  );
  if (overdueOrDueSoon.length > 0) {
    const overdueCount = overdueOrDueSoon.filter((v) => v.nextDueDate < todayStr || v.status === 'OVERDUE').length;
    insights.push({
      id: `ins-vax-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: overdueOrDueSoon[0].animalId,
      title: 'Vaccination Due / Overdue Compliance',
      category: 'Vaccination Compliance',
      description: `${overdueOrDueSoon.length} vaccination record(s) require scheduling (${overdueCount} overdue, ${overdueOrDueSoon.length - overdueCount} due within 7 days).`,
      severity: overdueCount > 0 ? 'CRITICAL' : 'WARNING',
      supportingData: `Vaccines: ${overdueOrDueSoon.slice(0, 4).map((v) => `${v.animalId} (${v.vaccineName})`).join('; ')}`,
      recommendedNextAction: 'Coordinate with attending veterinarian to administer due boosters.',
      insightSource: 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  }

  // 5. ML / AI Screening Summary (only from real HealthScan / BreedIdentification records)
  const pendingScans = scans.filter((s) => s.status === 'PENDING_REVIEW');
  if (pendingScans.length > 0) {
    insights.push({
      id: `ins-scan-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: pendingScans[0].animalId,
      title: 'Pending Veterinary Health Screenings',
      category: 'Disease Screening History',
      description: `${pendingScans.length} submitted visual health screening(s) await veterinarian clinical review.`,
      severity: pendingScans.some((s) => s.riskCategory === 'HIGH') ? 'CRITICAL' : 'INFO',
      supportingData: `Latest scan ${pendingScans[0].scanId} (${pendingScans[0].scanType}) status: ${pendingScans[0].modelStatus}.`,
      recommendedNextAction: 'Open Veterinarian Portal to review submitted screening images and log findings.',
      insightSource: pendingScans[0].modelStatus === 'TRAINED_MODEL' ? 'ML_MODEL' : 'RULE_BASED',
      createdAt: new Date().toISOString(),
    });
  }

  const completedBreedScans = breedScans.filter((b) => b.inferenceStatus === 'COMPLETED' || b.inferenceStatus === 'LOW_CONFIDENCE');
  if (completedBreedScans.length > 0) {
    const lowConfCount = completedBreedScans.filter((b) => b.lowConfidenceWarning).length;
    insights.push({
      id: `ins-breed-ml-${primaryFarmId}`,
      farmId: primaryFarmId,
      animalId: completedBreedScans[0].animalId,
      title: 'ML Breed Classification Activity',
      category: 'Breed Distribution',
      description: `${completedBreedScans.length} ML breed inference(s) recorded (${lowConfCount} flagged with low confidence <70%).`,
      severity: lowConfCount > 0 ? 'WARNING' : 'INFO',
      supportingData: `Most recent ML prediction: ${completedBreedScans[0].predictedBreed} (${completedBreedScans[0].confidence}%).`,
      recommendedNextAction: lowConfCount > 0 ? 'Re-capture clearer side-profile images for low-confidence scans.' : 'Link verified scans to animal profiles.',
      insightSource: 'ML_MODEL',
      createdAt: new Date().toISOString(),
    });
  }

  // Persist snapshot of generated insights for auditability
  if (insights.length > 0) {
    await Promise.all(
      insights.map((ins) =>
        AIInsight.findOneAndUpdate(
          { id: ins.id },
          { ...ins, createdAt: new Date() },
          { upsert: true, new: true }
        ).catch(() => undefined)
      )
    );
  }

  return insights;
}
