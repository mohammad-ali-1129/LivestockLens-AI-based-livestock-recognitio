import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Hoist test env setup before importing app/env modules
vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/ai-livestock-test-db';
  process.env.JWT_SECRET = 'vitest_super_secret_key_for_integration_tests_2026';
});

import { createApp } from '../server/app';
import { connectDB } from '../server/config/db';
import { googleTokenVerifier } from '../server/services/authService';
import { Farm, User } from '../server/models';
import { AppError } from '../server/utils/errors';

const app = createApp();

describe('AI Livestock Intelligence Platform — End-to-End Backend API Suite', () => {
  let farmerToken = '';
  let farmer2Token = '';
  let vetToken = '';
  let adminToken = '';
  let createdAnimalId = '';
  let createdAlertId = '';

  beforeAll(async () => {
    const ok = await connectDB();
    expect(ok).toBe(true);
    await mongoose.connection.dropDatabase();

    // Seed authorized Veterinarian and Admin for RBAC tests
    const passHash = await bcrypt.hash('TestPass@123', 10);
    await Farm.create([
      {
        id: 'farm-vet-test',
        name: 'Test Farm Alpha',
        ownerId: 'vet-user-1',
        location: 'Anand',
        latitude: 22.5645,
        longitude: 72.9289,
        geofenceRadiusMeters: 500,
      },
    ]);
    await User.create([
      {
        id: 'vet-user-1',
        name: 'Dr. Vet Tester',
        email: 'vet.test@agrotech.ai',
        passwordHash: passHash,
        role: 'VETERINARIAN',
        farmId: 'farm-vet-test',
        assignedFarmIds: ['farm-vet-test'],
        isEmailVerified: true,
        isActive: true,
      },
      {
        id: 'admin-user-1',
        name: 'Admin Tester',
        email: 'admin.test@agrotech.ai',
        passwordHash: passHash,
        role: 'ADMIN',
        farmId: 'farm-vet-test',
        assignedFarmIds: ['farm-vet-test'],
        isEmailVerified: true,
        isActive: true,
      },
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('1. Authentication, Sessions, & Google ID Token Verification', () => {
    it('rejects unauthenticated access to protected routes', async () => {
      const res = await request(app).get('/api/animals');
      expect(res.status).toBe(401);
    });

    it('registers a new farmer and ignores client-supplied role escalation', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Farmer One',
        email: 'farmer1@test.ai',
        password: 'Password@123',
        farmName: 'Alpha Test Farm',
        role: 'ADMIN', // Attempted privilege escalation must be ignored
      });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('FARMER');
      expect(res.body.token).toBeTruthy();
      expect(res.headers['set-cookie']?.some((c: string) => c.includes('HttpOnly'))).toBe(true);
      farmerToken = res.body.token;
    });

    it('logs in with valid credentials and rejects wrong password', async () => {
      const bad = await request(app).post('/api/auth/login').send({
        email: 'farmer1@test.ai',
        password: 'WrongPassword!',
      });
      expect(bad.status).toBe(401);

      const good = await request(app).post('/api/auth/login').send({
        email: 'farmer1@test.ai',
        password: 'Password@123',
      });
      expect(good.status).toBe(200);
      farmerToken = good.body.token;
    });

    it('persists session via GET /api/auth/me and revokes on logout', async () => {
      const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${farmerToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.email).toBe('farmer1@test.ai');

      const outRes = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${farmerToken}`);
      expect(outRes.status).toBe(200);

      const afterLogout = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${farmerToken}`);
      expect(afterLogout.status).toBe(401);

      // Re-login for remaining tests
      const relogin = await request(app).post('/api/auth/login').send({
        email: 'farmer1@test.ai',
        password: 'Password@123',
      });
      farmerToken = relogin.body.token;
    });

    it('handles forgot-password and reset-password securely', async () => {
      const reg2 = await request(app).post('/api/auth/register').send({
        name: 'Farmer Two',
        email: 'farmer2@test.ai',
        password: 'Password@123',
      });
      farmer2Token = reg2.body.token;

      const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'farmer2@test.ai' });
      expect(forgot.status).toBe(200);
      expect(forgot.body.devResetToken).toBeTruthy();

      const reset = await request(app).post('/api/auth/reset-password').send({
        token: forgot.body.devResetToken,
        newPassword: 'NewPassword@456',
      });
      expect(reset.status).toBe(200);

      // Old token revoked after reset
      const oldMe = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${farmer2Token}`);
      expect(oldMe.status).toBe(401);

      const relogin2 = await request(app).post('/api/auth/login').send({
        email: 'farmer2@test.ai',
        password: 'NewPassword@456',
      });
      expect(relogin2.status).toBe(200);
      farmer2Token = relogin2.body.token;
    });

    it('verifies new & existing Google users and rejects invalid/expired tokens', async () => {
      const spy = vi.spyOn(googleTokenVerifier, 'verify');

      // New Google user
      spy.mockResolvedValueOnce({
        sub: 'google-sub-999',
        email: 'google.farmer@test.ai',
        email_verified: true,
        name: 'Google Farmer',
      });
      const gNew = await request(app).post('/api/auth/google').send({ credential: 'valid.google.id.token.1' });
      expect(gNew.status).toBe(200);
      expect(gNew.body.user.authProvider).toBe('google');
      expect(gNew.body.user.role).toBe('FARMER');

      // Existing Google user
      spy.mockResolvedValueOnce({
        sub: 'google-sub-999',
        email: 'google.farmer@test.ai',
        email_verified: true,
        name: 'Google Farmer',
      });
      const gExisting = await request(app).post('/api/auth/google').send({ credential: 'valid.google.id.token.2' });
      expect(gExisting.status).toBe(200);
      expect(gExisting.body.user.id).toBe(gNew.body.user.id);

      // Invalid credential
      spy.mockRejectedValueOnce(new AppError('Invalid Google credential', 401, 'INVALID_GOOGLE_TOKEN'));
      const gInvalid = await request(app).post('/api/auth/google').send({ credential: 'invalid.token.value' });
      expect(gInvalid.status).toBe(401);

      // Expired credential
      spy.mockRejectedValueOnce(new AppError('Google credential has expired.', 401, 'EXPIRED_GOOGLE_TOKEN'));
      const gExpired = await request(app).post('/api/auth/google').send({ credential: 'expired.token.value' });
      expect(gExpired.status).toBe(401);

      spy.mockRestore();
    });
  });

  describe('2. Animals CRUD, RBAC, & Cross-Farm Data Isolation', () => {
    it('creates, lists, updates, and fetches animal details for Farmer 1', async () => {
      const createRes = await request(app)
        .post('/api/animals')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({
          tagNumber: 'COW-7001',
          name: 'Lakshmi',
          species: 'Cattle',
          breed: 'Gir',
          gender: 'Female',
          ageMonths: 36,
          weightKg: 450,
          milkYieldLitersPerDay: 18,
        });
      expect(createRes.status).toBe(201);
      createdAnimalId = createRes.body.animal.id;

      const listRes = await request(app)
        .get('/api/animals?search=COW-7001')
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.animals.length).toBe(1);

      const detailRes = await request(app)
        .get(`/api/animals/${createdAnimalId}`)
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.animal.tagNumber).toBe('COW-7001');
    });

    it('prevents Farmer 2 from reading or modifying Farmer 1 animals', async () => {
      const crossRead = await request(app)
        .get(`/api/animals/${createdAnimalId}`)
        .set('Authorization', `Bearer ${farmer2Token}`);
      expect(crossRead.status).toBe(403);

      const crossEdit = await request(app)
        .put(`/api/animals/${createdAnimalId}`)
        .set('Authorization', `Bearer ${farmer2Token}`)
        .send({ weightKg: 999 });
      expect(crossEdit.status).toBe(403);
    });

    it('blocks Farmer from Veterinarian Portal and allows Veterinarian & Admin', async () => {
      const farmerVet = await request(app)
        .get('/api/veterinarian')
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(farmerVet.status).toBe(403);

      const vetLogin = await request(app).post('/api/auth/login').send({
        email: 'vet.test@agrotech.ai',
        password: 'TestPass@123',
      });
      vetToken = vetLogin.body.token;

      const vetPortal = await request(app)
        .get('/api/veterinarian')
        .set('Authorization', `Bearer ${vetToken}`);
      expect(vetPortal.status).toBe(200);

      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin.test@agrotech.ai',
        password: 'TestPass@123',
      });
      adminToken = adminLogin.body.token;

      const usersRes = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
      expect(usersRes.status).toBe(200);
      expect(usersRes.body.users.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('3. Health Risk Engine, AI Screening, Milk Baseline, Alerts, IoT & Reports', () => {
    it('evaluates Health Risk Engine and creates persistent critical alert', async () => {
      const res = await request(app)
        .post('/api/health/records')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({
          animalId: 'COW-7001',
          temperatureC: 40.1,
          heartRateBpm: 98,
          activityIndex: 40,
          observations: 'Fever test case',
        });
      expect(res.status).toBe(201);
      expect(res.body.riskEvaluation.riskLevel).toBe('HIGH');

      const alertsRes = await request(app).get('/api/alerts').set('Authorization', `Bearer ${farmerToken}`);
      expect(alertsRes.status).toBe(200);
      expect(alertsRes.body.alerts.length).toBeGreaterThanOrEqual(1);
      createdAlertId = alertsRes.body.alerts[0].id;
    });

    it('handles breed identification honestly when weights are unavailable and saves history', async () => {
      const res = await request(app)
        .post('/api/breed-identification')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({ imageUrl: '/images/cow_gir.jpg', animalId: 'COW-7001' });
      expect(res.status).toBe(200);
      expect(res.body.result.inferenceStatus).toBe('MODEL_UNAVAILABLE');

      const hist = await request(app)
        .get('/api/breed-identification/history')
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(hist.status).toBe(200);
      expect(hist.body.history.length).toBe(1);
    });

    it('detects milk yield drop anomalies relative to animal baseline', async () => {
      await request(app)
        .post('/api/milk-production')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({ animalId: 'COW-7001', date: '2026-11-28', morningYieldLiters: 10, eveningYieldLiters: 10 });
      await request(app)
        .post('/api/milk-production')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({ animalId: 'COW-7001', date: '2026-11-29', morningYieldLiters: 10, eveningYieldLiters: 10 });

      const dropRes = await request(app)
        .post('/api/milk-production')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({ animalId: 'COW-7001', date: '2026-11-30', morningYieldLiters: 4, eveningYieldLiters: 4 });
      expect(dropRes.status).toBe(201);
      expect(dropRes.body.log.anomalyDetected).toBe(true);
    });

    it('marks alerts read and mark-all-read without route collision', async () => {
      const single = await request(app)
        .put(`/api/alerts/${createdAlertId}/read`)
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(single.status).toBe(200);

      const all = await request(app)
        .put('/api/alerts/mark-all-read')
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(all.status).toBe(200);

      const after = await request(app).get('/api/alerts').set('Authorization', `Bearer ${farmerToken}`);
      expect(after.body.unreadCount).toBe(0);
    });

    it('ingests IoT sensor reading with duplicate eventId protection and GPS geofence check', async () => {
      const gps = await request(app)
        .post('/api/sensors/readings')
        .set('X-Sensor-Api-Key', process.env.SENSOR_API_KEY || 'dev-iot-sensor-ingest-key')
        .send({
          animalId: 'COW-7001',
          sensorId: 'IOT-GPS-01',
          eventId: 'evt-unique-001',
          metric: 'gps',
          value: 1,
          unit: 'deg',
          latitude: 22.35,
          longitude: 73.25,
          dataSource: 'SENSOR',
        });
      expect(gps.status).toBe(201);
      expect(gps.body.geofenceViolation).toBe(true);

      const dup = await request(app)
        .post('/api/sensors/readings')
        .set('X-Sensor-Api-Key', process.env.SENSOR_API_KEY || 'dev-iot-sensor-ingest-key')
        .send({
          animalId: 'COW-7001',
          sensorId: 'IOT-GPS-01',
          eventId: 'evt-unique-001',
          metric: 'gps',
          value: 1,
          unit: 'deg',
          latitude: 22.35,
          longitude: 73.25,
          dataSource: 'SENSOR',
        });
      expect(dup.status).toBe(200);
      expect(dup.body.duplicate).toBe(true);
    });

    it('generates real CSV and PDF reports from MongoDB records and persists settings', async () => {
      const csvRes = await request(app)
        .get('/api/reports/export/csv?reportType=herd_health')
        .set('Authorization', `Bearer ${farmerToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.text).toContain('COW-7001');

      const pdfRes = await request(app)
        .get('/api/reports/export/pdf?reportType=herd_health')
        .set('Authorization', `Bearer ${farmerToken}`)
        .buffer(true);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
      expect(pdfRes.body.toString('ascii', 0, 4)).toBe('%PDF');

      const setRes = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${farmerToken}`)
        .send({ farm: { geofenceRadiusMeters: 750 } });
      expect(setRes.status).toBe(200);
      expect(setRes.body.farm.geofenceRadiusMeters).toBe(750);
    });
  });
});
