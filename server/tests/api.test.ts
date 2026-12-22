import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { closeDb, initDatabase } from '../src/db/index.js';
import { seedDatabase } from '../src/db/seed.js';

describe('Bill Bachao API integration flows', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    const db = initDatabase(':memory:');
    seedDatabase(db);
    app = createApp();
  });

  afterEach(() => {
    closeDb();
  });

  async function loginAs(email: string, password: string) {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return res.body as { token: string; user: { id: number; role: string; email: string } };
  }

  it('rejects weak passwords and invalid emails on registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'weak',
    });
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.name).toBeDefined();
    expect(res.body.fieldErrors.email).toBeDefined();
    expect(res.body.fieldErrors.password).toBeDefined();
  });

  it('registers a new user and prevents duplicate email signup', async () => {
    const first = await request(app).post('/api/auth/register').send({
      name: 'Bilal Ahmed',
      email: 'bilal@example.com',
      password: 'Password123',
      city: 'Gujranwala',
    });
    expect(first.status).toBe(201);
    expect(first.body.user.role).toBe('user');
    expect(first.body.user.password_hash).toBeUndefined();

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Bilal Copy',
      email: 'bilal@example.com',
      password: 'Password123',
    });
    expect(duplicate.status).toBe(409);
  });

  it('blocks unauthenticated access to protected routes and invalid logins', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ali@billbachao.pk', password: 'WrongPassword1' });
    expect(badLogin.status).toBe(401);

    const noAuth = await request(app).get('/api/readings');
    expect(noAuth.status).toBe(401);

    const noAuthAdmin = await request(app).get('/api/dashboard/admin');
    expect(noAuthAdmin.status).toBe(401);
  });

  it('enforces RBAC: standard user cannot manage plates or view admin console', async () => {
    const userAuth = await loginAs('ali@billbachao.pk', 'User123!');

    const adminDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${userAuth.token}`);
    expect(adminDash.status).toBe(403);

    const createPlate = await request(app)
      .post('/api/plates')
      .set('Authorization', `Bearer ${userAuth.token}`)
      .send({
        brand: 'TestBrand',
        model: 'X600',
        wattage: 600,
        pricePkr: 32000,
        panelType: 'N-Type',
        efficiency: 22.5,
        warrantyYears: 25,
      });
    expect(createPlate.status).toBe(403);
  });

  it('supports full CRUD on solar plates as admin plus search/filter/sort', async () => {
    const admin = await loginAs('admin@billbachao.pk', 'Admin123!');

    const created = await request(app)
      .post('/api/plates')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        brand: 'Risen',
        model: 'Titan S 600W',
        wattage: 600,
        pricePkr: 34000,
        panelType: 'Bifacial',
        efficiency: 22.9,
        warrantyYears: 30,
        sqftPerPlate: 21,
        stockQty: 40,
        inStock: true,
      });
    expect(created.status).toBe(201);
    const id = created.body.plate.id as number;

    const filtered = await request(app).get('/api/plates?search=Risen&type=Bifacial');
    expect(filtered.status).toBe(200);
    expect(filtered.body.plates).toHaveLength(1);

    const updated = await request(app)
      .put(`/api/plates/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ pricePkr: 33000, stockQty: 25 });
    expect(updated.status).toBe(200);
    expect(updated.body.plate.pricePkr).toBe(33000);
    expect(updated.body.plate.stockQty).toBe(25);

    const deleted = await request(app)
      .delete(`/api/plates/${id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(deleted.status).toBe(200);
  });

  it('supports full CRUD on meter readings and triggers overuse notification', async () => {
    const ali = await loginAs('ali@billbachao.pk', 'User123!');

    // Validation: current < previous must fail
    const invalid = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${ali.token}`)
      .send({
        label: 'Bad Reading',
        previousReading: 500,
        currentReading: 400,
        readingMonth: '2026-12',
      });
    expect(invalid.status).toBe(400);

    // Create overuse reading (>300 units)
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${ali.token}`)
      .send({
        label: 'Roof Unit Meter',
        previousReading: 2000,
        currentReading: 2550,
        readingMonth: '2026-12',
        notes: 'AC test',
      });
    expect(created.status).toBe(201);
    expect(created.body.reading.unitsConsumed).toBe(550);
    expect(created.body.reading.slabStatus).toBe('overuse');
    const readingId = created.body.reading.id as number;

    // Cross-user isolation: Fatima cannot read or delete Ali's reading
    const fatima = await loginAs('fatima@billbachao.pk', 'User123!');
    const forbiddenGet = await request(app)
      .get(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${fatima.token}`);
    expect(forbiddenGet.status).toBe(403);

    // Ali updates it
    const updated = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${ali.token}`)
      .send({ currentReading: 2250 });
    expect(updated.status).toBe(200);
    expect(updated.body.reading.unitsConsumed).toBe(250);
    expect(updated.body.reading.slabStatus).toBe('moderate');

    // Ali receives overuse notification
    const notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ali.token}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.notifications.some((n: { title: string }) => n.title.includes('550 units'))).toBe(true);

    const deleted = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${ali.token}`);
    expect(deleted.status).toBe(200);
  });

  it('supports full CRUD on quotations linked to plate and reading, with admin approval', async () => {
    const ali = await loginAs('ali@billbachao.pk', 'User123!');
    const admin = await loginAs('admin@billbachao.pk', 'Admin123!');

    const platesRes = await request(app).get('/api/plates');
    const plateId = platesRes.body.plates[0].id as number;

    const created = await request(app)
      .post('/api/quotations')
      .set('Authorization', `Bearer ${ali.token}`)
      .send({
        plateId,
        unitsPerMonth: 600,
        customerNotes: 'Please include net metering.',
      });
    expect(created.status).toBe(201);
    expect(created.body.quotation.status).toBe('pending');
    expect(created.body.quotation.systemKw).toBe(5);
    const quoteId = created.body.quotation.id as number;

    // Standard user cannot self-approve
    const selfApprove = await request(app)
      .put(`/api/quotations/${quoteId}`)
      .set('Authorization', `Bearer ${ali.token}`)
      .send({ status: 'approved' });
    expect(selfApprove.status).toBe(403);

    // Admin approves
    const approved = await request(app)
      .put(`/api/quotations/${quoteId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'approved', adminNotes: 'Ready for installation.' });
    expect(approved.status).toBe(200);
    expect(approved.body.quotation.status).toBe('approved');
    expect(approved.body.quotation.adminNotes).toBe('Ready for installation.');

    // Owner deletes
    const deleted = await request(app)
      .delete(`/api/quotations/${quoteId}`)
      .set('Authorization', `Bearer ${ali.token}`);
    expect(deleted.status).toBe(200);
  });

  it('validates contact inquiry submissions and persists them for admin', async () => {
    const res = await request(app).post('/api/contact').send({
      name: 'Sadia Khan',
      phone: '+92 300 5551111',
      email: 'sadia@example.com',
      monthlyUnits: 450,
      message: 'Need a quote for a 4kW system in Gujranwala.',
    });
    expect(res.status).toBe(201);

    const admin = await loginAs('admin@billbachao.pk', 'Admin123!');
    const adminDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.overview.inquiriesCount).toBe(1);
  });

  it('validates meter photo upload mime types and accepts valid PNG', async () => {
    const ali = await loginAs('ali@billbachao.pk', 'User123!');

    const badFile = await request(app)
      .post('/api/uploads/meter-photo')
      .set('Authorization', `Bearer ${ali.token}`)
      .attach('photo', Buffer.from('not-an-image'), {
        filename: 'script.txt',
        contentType: 'text/plain',
      });
    expect(badFile.status).toBe(400);

    // Minimal valid 1x1 PNG buffer
    const pngBuf = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const okFile = await request(app)
      .post('/api/uploads/meter-photo')
      .set('Authorization', `Bearer ${ali.token}`)
      .attach('photo', pngBuf, {
        filename: 'meter.png',
        contentType: 'image/png',
      });
    expect(okFile.status).toBe(201);
    expect(okFile.body.photoUrl).toMatch(/^\/uploads\/.+\.png$/);

    // Clean up temporary test upload
    const filename = String(okFile.body.photoUrl).replace('/uploads/', '');
    const uploadedPath = path.join(config.uploadDir, filename);
    if (fs.existsSync(uploadedPath)) {
      fs.unlinkSync(uploadedPath);
    }
  });
});
