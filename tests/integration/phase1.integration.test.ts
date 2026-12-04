import 'dotenv/config';
import { describe, expect, it, afterAll } from 'vitest';
import request from 'supertest';
import nodemailer from 'nodemailer';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/database';

const runIntegration = process.env.RUN_INTEGRATION === 'true';

describe.skipIf(!runIntegration)('Phase 1 Live Integration (PostgreSQL + SMTP)', () => {
  const app = createApp();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('serves API health endpoint', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('logs in seeded ADMIN from env and reads dashboard & RBAC roles', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: process.env.ADMIN_SEED_EMAIL,
        password: process.env.ADMIN_SEED_PASSWORD,
      });

    expect(login.status).toBe(200);
    expect(login.body.data.user.roles).toContain('ADMIN');

    const token = login.body.data.accessToken;

    const overview = await request(app)
      .get('/api/v1/admin/dashboard-overview')
      .set('Authorization', `Bearer ${token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.totalUsers).toBeGreaterThanOrEqual(1);

    const roles = await request(app)
      .get('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${token}`);
    expect(roles.status).toBe(200);
    expect(roles.body.data.length).toBe(3);
  });

  it('verifies SMTP email transport credentials', async () => {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const verified = await transporter.verify();
    expect(verified).toBe(true);
  });
});
