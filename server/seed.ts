import bcrypt from 'bcryptjs';
import { connectDB } from './config/db';
import { env } from './config/env';
import {
  Alert,
  Animal,
  Breed,
  BreedIdentification,
  Consultation,
  Farm,
  HealthRecord,
  HealthScan,
  MedicalRecord,
  MilkProduction,
  NotificationPreference,
  SensorReading,
  User,
  Vaccination,
} from './models';

export async function seedDatabase() {
  if (env.isProd) {
    throw new Error('Refusing to run development seed script in production environment.');
  }

  const connected = await connectDB();
  if (!connected) {
    throw new Error('MongoDB connection failed during seed.');
  }

  await Promise.all([
    User.deleteMany({}),
    Farm.deleteMany({}),
    Animal.deleteMany({}),
    Breed.deleteMany({}),
    HealthRecord.deleteMany({}),
    HealthScan.deleteMany({}),
    BreedIdentification.deleteMany({}),
    Vaccination.deleteMany({}),
    MedicalRecord.deleteMany({}),
    MilkProduction.deleteMany({}),
    SensorReading.deleteMany({}),
    Alert.deleteMany({}),
    Consultation.deleteMany({}),
    NotificationPreference.deleteMany({}),
  ]);

  const demoPasswordHash = await bcrypt.hash('Demo@1234', 10);

  // 1. Seed Farms
  await Farm.create([
    {
      id: 'farm-alpha',
      name: '[DEV DEMO] AgroTech Farm Alpha',
      ownerId: 'user-farmer-1',
      location: 'Anand, Gujarat, India',
      address: 'Plot 14, Dairy Corridor, Anand 388001',
      latitude: 22.5645,
      longitude: 72.9289,
      geofenceRadiusMeters: 600,
      defaultUnits: 'metric',
      climateZone: 'Semi-Arid Tropical',
    },
    {
      id: 'farm-beta',
      name: '[DEV DEMO] GreenValley Dairy Beta',
      ownerId: 'user-farmer-2',
      location: 'Karnal, Haryana, India',
      address: 'Sector 8, Livestock Belt, Karnal 132001',
      latitude: 29.6857,
      longitude: 76.9905,
      geofenceRadiusMeters: 800,
      defaultUnits: 'metric',
      climateZone: 'Subtropical Plains',
    },
  ]);

  // 2. Seed Users (Farmer, Veterinarian, Local Dev Admin)
  const users = await User.create([
    {
      id: 'user-farmer-1',
      name: 'Dr. Aarav Sharma [Demo Farmer]',
      email: 'dr.sharma@agrotech.ai',
      passwordHash: demoPasswordHash,
      role: 'FARMER',
      farmId: 'farm-alpha',
      assignedFarmIds: ['farm-alpha'],
      authProvider: 'email',
      isEmailVerified: true,
      profileImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    },
    {
      id: 'user-farmer-2',
      name: 'Rajesh Verma [Demo Farmer 2]',
      email: 'rajesh@greenvalley.ai',
      passwordHash: demoPasswordHash,
      role: 'FARMER',
      farmId: 'farm-beta',
      assignedFarmIds: ['farm-beta'],
      authProvider: 'email',
      isEmailVerified: true,
    },
    {
      id: 'user-vet-1',
      name: 'Dr. Ananya Rao [Demo Vet]',
      email: 'vet.rao@agrotech.ai',
      passwordHash: demoPasswordHash,
      role: 'VETERINARIAN',
      farmId: 'farm-alpha',
      assignedFarmIds: ['farm-alpha', 'farm-beta'],
      authProvider: 'email',
      isEmailVerified: true,
      profileImage: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=200',
    },
    {
      id: 'user-admin-dev',
      name: 'Platform Admin [Local Dev Only]',
      email: 'admin@agrotech.ai',
      passwordHash: demoPasswordHash,
      role: 'ADMIN',
      farmId: 'farm-alpha',
      assignedFarmIds: ['farm-alpha', 'farm-beta'],
      authProvider: 'email',
      isEmailVerified: true,
      profileImage: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    },
  ]);

  await NotificationPreference.create(
    users.map((u: any) => ({ id: `np-${u.id}`, userId: u.id }))
  );

  // 3. Seed Breed Knowledge Database
  await Breed.create([
    {
      id: 'breed-gir',
      name: 'Gir',
      species: 'Cattle',
      origin: 'Gujarat, India',
      physicalCharacteristics: ['Convex prominent forehead', 'Long pendulous curled ears', 'Speckled red-brown coat', 'Large dorsal hump'],
      climateSuitability: 'Tropical & semi-arid heat-prone regions',
      typicalWeightRange: '350–500 kg',
      typicalMilkRange: '12–20 L/day',
      heatTolerance: 'Excellent (up to 48°C)',
      managementInfo: 'Ideal for tropical A2 dairy; maintain shade, mineral licks, and routine FMD/HS boosters.',
      description: 'Iconic zebu breed from Gujarat renowned for A2 milk fat quality, tick resistance, and heat endurance.',
      imageUrl: '/images/cow_gir.jpg',
    },
    {
      id: 'breed-sahiwal',
      name: 'Sahiwal',
      species: 'Cattle',
      origin: 'Punjab / Sindh',
      physicalCharacteristics: ['Uniform reddish-dun coat', 'Voluminous dewlap', 'Well-developed thoracic hump'],
      climateSuitability: 'Hot subtropical & tropical dairy belts',
      typicalWeightRange: '400–550 kg',
      typicalMilkRange: '14–22 L/day',
      heatTolerance: 'Excellent',
      managementInfo: 'High butterfat dairy zebu; requires balanced green fodder + concentrate during peak lactation.',
      description: 'Premier zebu dairy breed known for high milk solids and strong parasite resistance.',
      imageUrl: '/images/cow_sahiwal.jpg',
    },
    {
      id: 'breed-holstein',
      name: 'Holstein Friesian',
      species: 'Cattle',
      origin: 'Netherlands / Germany',
      physicalCharacteristics: ['Black-and-white piebald markings', 'Level backline without hump', 'High-capacity udder'],
      climateSuitability: 'Temperate regions; requires cooling/misting above 30°C',
      typicalWeightRange: '580–750 kg',
      typicalMilkRange: '25–35 L/day',
      heatTolerance: 'Moderate',
      managementInfo: 'High metabolic intake; prioritize thermal cooling and somatic cell count monitoring.',
      description: 'High-volume Bos taurus dairy breed requiring careful thermal and nutritional management.',
      imageUrl: '/images/cow_holstein.jpg',
    },
    {
      id: 'breed-red-sindhi',
      name: 'Red Sindhi',
      species: 'Cattle',
      origin: 'Sindh',
      physicalCharacteristics: ['Deep mahogany red coat', 'Compact dairy frame', 'Curved lateral horns'],
      climateSuitability: 'Warm tropical coastal and dry zones',
      typicalWeightRange: '320–450 kg',
      typicalMilkRange: '10–16 L/day',
      heatTolerance: 'Very High',
      managementInfo: 'Feed-efficient zebu breed suited for semi-intensive grazing.',
      description: 'Hardy tropical dairy zebu valued for resilience and feed conversion efficiency.',
    },
    {
      id: 'breed-tharparkar',
      name: 'Tharparkar',
      species: 'Cattle',
      origin: 'Thar Desert (Rajasthan / Sindh)',
      physicalCharacteristics: ['White to silver-grey coat', 'Lyre-shaped horns', 'Medium compact body'],
      climateSuitability: 'Arid desert climates',
      typicalWeightRange: '380–480 kg',
      typicalMilkRange: '10–16 L/day',
      heatTolerance: 'Exceptional',
      managementInfo: 'Thrives on dry roughage; ensure continuous clean drinking water.',
      description: 'Dual-purpose desert zebu breed known for drought survival and steady milk production.',
    },
    {
      id: 'breed-kankrej',
      name: 'Kankrej',
      species: 'Cattle',
      origin: 'North Gujarat & Rajasthan',
      physicalCharacteristics: ['Silver-grey to iron-black hide', 'Strong lyre horns', 'Heavy dewlap'],
      climateSuitability: 'Hot semi-arid plains',
      typicalWeightRange: '420–600 kg',
      typicalMilkRange: '10–15 L/day',
      heatTolerance: 'Excellent',
      managementInfo: 'Dual-purpose breed with strong disease hardiness.',
      description: 'Heavy Indian zebu breed combining strong draught conformation with reliable A2 milk.',
    },
  ]);

  // 4. Seed 24 Animals across Farm Alpha (20) & Farm Beta (4)
  const breedCycle = ['Gir', 'Sahiwal', 'Red Sindhi', 'Holstein Friesian', 'Tharparkar', 'Kankrej'];
  const zones = ['North Paddock A', 'East Pasture B', 'South Paddock C', 'Observation Barn 2', 'Veterinary Clinic Bay'];
  const animalsData: any[] = [];

  for (let i = 1; i <= 24; i++) {
    const isBeta = i > 20;
    const farmId = isBeta ? 'farm-beta' : 'farm-alpha';
    const breed = breedCycle[(i - 1) % breedCycle.length];
    const tagNum = `COW-${1020 + i}`;
    const status: 'healthy' | 'observation' | 'critical' =
      i === 4 || i === 18 ? 'critical' : i === 3 || i === 6 || i === 14 ? 'observation' : 'healthy';
    const score = status === 'critical' ? 56 : status === 'observation' ? 76 : 92 + (i % 7);
    const baseLat = isBeta ? 29.6857 : 22.5645;
    const baseLon = isBeta ? 76.9905 : 72.9289;

    animalsData.push({
      id: `anim-${100 + i}`,
      rfidTag: `RFID-984-${200 + i}`,
      tagNumber: tagNum,
      name: `[Demo] ${breed} #${i}`,
      species: 'Cattle',
      breed,
      gender: i % 9 === 0 ? 'Male' : 'Female',
      dateOfBirth: `2023-0${((i - 1) % 9) + 1}-15`,
      ageMonths: 22 + (i % 24),
      weightKg: breed === 'Holstein Friesian' ? 540 + i * 2 : 390 + i * 3,
      farmId,
      assignedVetId: 'user-vet-1',
      healthStatus: status,
      healthScore: score,
      milkYieldLitersPerDay: i % 9 === 0 ? 0 : status === 'critical' ? 7.5 : Number((14 + (i % 10) * 1.1).toFixed(1)),
      pregnancyStatus: i % 4 === 0 ? 'Pregnant (5m)' : 'Non-Pregnant',
      vaccinationStatus: i % 5 === 0 ? 'Due Soon' : 'Up to Date',
      imageUrl: breed === 'Sahiwal' ? '/images/cow_sahiwal.jpg' : breed === 'Holstein Friesian' ? '/images/cow_holstein.jpg' : '/images/cow_gir.jpg',
      location: {
        latitude: Number((baseLat + ((i % 7) - 3) * 0.0008).toFixed(6)),
        longitude: Number((baseLon + ((i % 5) - 2) * 0.0009).toFixed(6)),
        lastUpdated: new Date(Date.now() - i * 180000).toISOString(),
        pastureZone: status === 'critical' ? 'Veterinary Clinic Bay' : zones[i % 4],
        xPercentage: 18 + ((i * 13) % 68),
        yPercentage: 22 + ((i * 17) % 58),
        dataSource: 'SIMULATION',
      },
      notes: '[DEV DEMO] Seeded livestock profile for development and testing.',
    });
  }
  await Animal.create(animalsData);

  // 5. Seed Health Records
  await HealthRecord.create([
    {
      id: 'hrec-1',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      recordedBy: 'Dr. Ananya Rao [Demo Vet]',
      temperatureC: 39.9,
      heartRateBpm: 94,
      respiratoryRate: 38,
      activityIndex: 42,
      weightKg: 548,
      bodyConditionScore: 3.0,
      foodIntakeKg: 9.5,
      waterIntakeLiters: 28,
      milkYieldLiters: 7.5,
      healthStatus: 'critical',
      healthScore: 56,
      riskLevel: 'HIGH',
      riskReasons: ['Pyrexia alert: body temperature 39.9°C exceeds Cattle critical threshold (>=39.7°C).', 'Reduced activity index (42/100) below Cattle minimum baseline (60).'],
      observations: '[DEV DEMO] Lethargy and elevated temperature observed during morning check.',
      recordedAt: new Date(Date.now() - 2 * 3600000),
    },
    {
      id: 'hrec-2',
      animalId: 'COW-1023',
      farmId: 'farm-alpha',
      recordedBy: 'Dr. Aarav Sharma [Demo Farmer]',
      temperatureC: 39.3,
      heartRateBpm: 76,
      respiratoryRate: 28,
      activityIndex: 66,
      weightKg: 425,
      bodyConditionScore: 3.5,
      healthStatus: 'observation',
      healthScore: 76,
      riskLevel: 'MODERATE',
      riskReasons: ['Mildly elevated temperature 39.3°C above Cattle normal upper bound (39.2°C).'],
      observations: '[DEV DEMO] Mild temperature elevation; placed under observation.',
      recordedAt: new Date(Date.now() - 5 * 3600000),
    },
    {
      id: 'hrec-3',
      animalId: 'COW-1021',
      farmId: 'farm-alpha',
      recordedBy: 'Dr. Aarav Sharma [Demo Farmer]',
      temperatureC: 38.5,
      heartRateBpm: 66,
      respiratoryRate: 24,
      activityIndex: 91,
      weightKg: 460,
      bodyConditionScore: 3.75,
      healthStatus: 'healthy',
      healthScore: 95,
      riskLevel: 'LOW',
      riskReasons: ['All measured parameters are within expected Cattle physiological ranges.'],
      observations: '[DEV DEMO] Normal appetite and rumination.',
      recordedAt: new Date(Date.now() - 8 * 3600000),
    },
  ]);

  // 6. Seed Vaccinations
  const today = new Date();
  const fmtDate = (offsetDays: number) => new Date(today.getTime() + offsetDays * 86400000).toISOString().split('T')[0];

  await Vaccination.create([
    {
      id: 'vax-1',
      animalId: 'COW-1021',
      farmId: 'farm-alpha',
      species: 'Cattle',
      vaccineName: 'Foot & Mouth Disease (FMD)',
      administrationDate: fmtDate(-140),
      nextDueDate: fmtDate(40),
      administeredBy: 'Dr. Ananya Rao [Demo Vet]',
      reviewedByVet: 'Dr. Ananya Rao [Demo Vet]',
      batchNumber: 'FMD-2026-019',
      status: 'COMPLETED',
      scheduleNotes: '[DEV DEMO] Bi-annual FMD protocol.',
    },
    {
      id: 'vax-2',
      animalId: 'COW-1025',
      farmId: 'farm-alpha',
      species: 'Cattle',
      vaccineName: 'Haemorrhagic Septicaemia (HS)',
      administrationDate: fmtDate(-360),
      nextDueDate: fmtDate(4),
      administeredBy: 'Dr. Ananya Rao [Demo Vet]',
      batchNumber: 'HS-2025-882',
      status: 'UPCOMING',
      scheduleNotes: '[DEV DEMO] Pre-monsoon HS booster due.',
    },
    {
      id: 'vax-3',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      species: 'Cattle',
      vaccineName: 'Black Quarter (BQ)',
      administrationDate: fmtDate(-380),
      nextDueDate: fmtDate(-10),
      administeredBy: 'Dr. Ananya Rao [Demo Vet]',
      batchNumber: 'BQ-2025-441',
      status: 'OVERDUE',
      scheduleNotes: '[DEV DEMO] Defer until acute fever resolves per vet guidance.',
    },
  ]);

  // 7. Seed Medical Records
  await MedicalRecord.create([
    {
      id: 'mrec-1',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      examinationDate: fmtDate(-1),
      veterinarianId: 'user-vet-1',
      veterinarianName: 'Dr. Ananya Rao [Demo Vet]',
      clinicalFindings: '[DEV DEMO] Pyrexia (39.9°C) with reduced rumen motility.',
      symptoms: ['Elevated temperature', 'Reduced feed intake', 'Lethargy'],
      treatment: 'Supportive hydration & veterinary antipyretic therapy',
      medication: 'Meloxicam (per licensed vet Rx)',
      followUpDate: fmtDate(2),
      notes: 'Monitor temperature every 6 hours.',
      auditTrail: [
        { actorId: 'user-vet-1', actorName: 'Dr. Ananya Rao [Demo Vet]', action: 'CREATED_MEDICAL_RECORD', timestamp: new Date() },
      ],
    },
  ]);

  // 8. Seed Milk Production (7 days across multiple cows)
  const milkRows: any[] = [];
  const dairyTags = ['COW-1021', 'COW-1022', 'COW-1023', 'COW-1024', 'COW-1025', 'COW-1026'];
  for (let d = 6; d >= 0; d--) {
    const dateStr = fmtDate(-d);
    dairyTags.forEach((tag, idx) => {
      const isAnomalyDay = d === 0 && tag === 'COW-1024';
      const morning = isAnomalyDay ? 3.5 : Number((7.5 + idx * 0.7 + ((d + idx) % 3) * 0.3).toFixed(1));
      const evening = isAnomalyDay ? 4.0 : Number((7.2 + idx * 0.6 + ((d + idx) % 2) * 0.3).toFixed(1));
      const total = Number((morning + evening).toFixed(1));
      milkRows.push({
        id: `ml-${d}-${idx}`,
        animalId: tag,
        farmId: 'farm-alpha',
        date: dateStr,
        morningYieldLiters: morning,
        eveningYieldLiters: evening,
        totalYieldLiters: total,
        fatPercentage: Number((4.1 + (idx % 4) * 0.25).toFixed(2)),
        baselineAverageLiters: isAnomalyDay ? 18.6 : undefined,
        variancePercent: isAnomalyDay ? -59.7 : undefined,
        anomalyDetected: isAnomalyDay,
        anomalyReason: isAnomalyDay ? '[DEV DEMO] Yield dropped 59.7% vs 7-day baseline.' : undefined,
        recordedBy: 'Dr. Aarav Sharma [Demo Farmer]',
      });
    });
  }
  await MilkProduction.create(milkRows);

  // 9. Seed Consultations & HealthScan pending review
  await HealthScan.create([
    {
      id: 'hscan-demo-1',
      scanId: 'AI-SCAN-1001',
      animalId: 'COW-1023',
      farmId: 'farm-alpha',
      submittedBy: 'user-farmer-1',
      scanType: 'skin',
      imageUrl: '/images/cow_gir.jpg',
      detectedAbnormalities: [],
      observedFeatures: ['[DEV DEMO] Skin region photo uploaded for veterinary review'],
      riskCategory: 'PENDING_CLINICAL_REVIEW',
      confidenceScore: null,
      modelStatus: 'NO_TRAINED_MODEL_QUEUED_FOR_VET',
      modelVersion: 'unavailable',
      suggestedNextAction: 'Queued for attending veterinarian dermatological review.',
      vetReviewRequired: true,
      status: 'PENDING_REVIEW',
    },
  ]);

  await Consultation.create([
    {
      id: 'cons-demo-1',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      farmerId: 'user-farmer-1',
      farmerName: 'Dr. Aarav Sharma [Demo Farmer]',
      veterinarianId: 'user-vet-1',
      veterinarianName: 'Dr. Ananya Rao [Demo Vet]',
      consultationDate: fmtDate(0),
      reason: '[DEV DEMO] Elevated fever & reduced milk output',
      clinicalFindings: 'Pyrexia 39.9°C, mild dehydration',
      treatmentPlan: 'Oral electrolytes + antipyretic protocol',
      prescription: 'Supportive veterinary care per clinical exam',
      followUpDate: fmtDate(2),
      status: 'Under Review',
      auditTrail: [
        { actorId: 'user-vet-1', actorName: 'Dr. Ananya Rao [Demo Vet]', action: 'CLINICAL_CONSULTATION_LOGGED', timestamp: new Date() },
      ],
    },
  ]);

  // 10. Seed SensorReadings (labeled SIMULATION)
  await SensorReading.create([
    {
      id: 'sr-demo-1',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      sensorId: 'SIM-TAG-1024',
      eventId: 'demo-evt-1',
      metric: 'temperature',
      value: 39.9,
      unit: '°C',
      dataSource: 'SIMULATION',
      quality: 'GOOD',
      timestamp: new Date(Date.now() - 20 * 60000),
    },
    {
      id: 'sr-demo-2',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      sensorId: 'SIM-TAG-1024',
      eventId: 'demo-evt-2',
      metric: 'activity',
      value: 42,
      unit: 'idx',
      dataSource: 'SIMULATION',
      quality: 'GOOD',
      timestamp: new Date(Date.now() - 15 * 60000),
    },
  ]);

  // 11. Seed Alerts
  await Alert.create([
    {
      id: 'alt-demo-1',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      category: 'critical_health',
      title: '[DEV DEMO] High Temperature Detected (39.9°C)',
      message: 'COW-1024 exceeded normal cattle temperature threshold and showed reduced activity.',
      severity: 'CRITICAL',
      read: false,
      archived: false,
      timestamp: new Date(Date.now() - 25 * 60000),
    },
    {
      id: 'alt-demo-2',
      animalId: 'COW-1025',
      farmId: 'farm-alpha',
      category: 'vaccination_reminder',
      title: '[DEV DEMO] Haemorrhagic Septicaemia Booster Due',
      message: 'COW-1025 HS booster vaccination is due within 4 days.',
      severity: 'INFO',
      read: false,
      archived: false,
      timestamp: new Date(Date.now() - 90 * 60000),
    },
    {
      id: 'alt-demo-3',
      animalId: 'COW-1024',
      farmId: 'farm-alpha',
      category: 'milk_anomaly',
      title: '[DEV DEMO] Milk Yield Baseline Drop',
      message: 'COW-1024 daily milk yield dropped 59.7% compared to 7-day baseline.',
      severity: 'WARNING',
      read: false,
      archived: false,
      timestamp: new Date(Date.now() - 180 * 60000),
    },
  ]);

  console.log('[Seed] Development database seeded successfully!');
}

const isCliRun = process.argv[1]?.endsWith('seed.ts');
if (isCliRun) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}
