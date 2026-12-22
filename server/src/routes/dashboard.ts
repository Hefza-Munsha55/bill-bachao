import { Router } from 'express';
import { getDb } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', (req, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const readings = db
    .prepare(
      `SELECT id, label, units_consumed, estimated_bill_pkr, slab_status, reading_month
       FROM meter_readings
       WHERE user_id = ?
       ORDER BY reading_month ASC, id ASC`
    )
    .all(userId) as Array<{
    id: number;
    label: string;
    units_consumed: number;
    estimated_bill_pkr: number;
    slab_status: string;
    reading_month: string;
  }>;

  const totalReadings = readings.length;
  const latestReading = readings[readings.length - 1] ?? null;
  const avgMonthlyUnits =
    totalReadings > 0
      ? Math.round(readings.reduce((sum, r) => sum + r.units_consumed, 0) / totalReadings)
      : 0;
  const avgMonthlyBill =
    totalReadings > 0
      ? Math.round(readings.reduce((sum, r) => sum + r.estimated_bill_pkr, 0) / totalReadings)
      : 0;
  const overuseCount = readings.filter(
    (r) => r.slab_status === 'overuse' || r.slab_status === 'heavy'
  ).length;

  const quoteStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
              SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
              COALESCE(MAX(monthly_saving_pkr), 0) as bestMonthlySaving
       FROM quotations WHERE user_id = ?`
    )
    .get(userId) as {
    total: number;
    pending: number | null;
    approved: number | null;
    bestMonthlySaving: number;
  };

  const platesCount = (db.prepare('SELECT COUNT(*) as count FROM plates').get() as { count: number })
    .count;

  const monthlyTrend = readings.slice(-8).map((r) => ({
    month: r.reading_month,
    units: r.units_consumed,
    billPkr: r.estimated_bill_pkr,
    estimatedSolarBillPkr: Math.round(r.estimated_bill_pkr * 0.15),
  }));

  res.json({
    stats: {
      totalReadings,
      avgMonthlyUnits,
      avgMonthlyBill,
      overuseCount,
      totalQuotations: quoteStats.total,
      pendingQuotations: quoteStats.pending ?? 0,
      approvedQuotations: quoteStats.approved ?? 0,
      bestMonthlySaving: quoteStats.bestMonthlySaving,
      platesCount,
    },
    latestReading: latestReading
      ? {
          id: latestReading.id,
          label: latestReading.label,
          unitsConsumed: latestReading.units_consumed,
          estimatedBillPkr: latestReading.estimated_bill_pkr,
          slabStatus: latestReading.slab_status,
          readingMonth: latestReading.reading_month,
        }
      : null,
    monthlyTrend,
  });
});

router.get('/admin', requireRole('admin'), (_req, res) => {
  const db = getDb();

  const usersCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number })
    .count;
  const platesCount = (db.prepare('SELECT COUNT(*) as count FROM plates').get() as { count: number })
    .count;
  const readingsCount = (
    db.prepare('SELECT COUNT(*) as count FROM meter_readings').get() as { count: number }
  ).count;
  const inquiriesCount = (
    db.prepare('SELECT COUNT(*) as count FROM contact_inquiries').get() as { count: number }
  ).count;

  const statusRows = db
    .prepare('SELECT status, COUNT(*) as count FROM quotations GROUP BY status')
    .all() as Array<{ status: string; count: number }>;

  const quoteTotals = db
    .prepare(
      `SELECT COUNT(*) as total,
              COALESCE(SUM(estimated_cost_pkr), 0) as pipelinePkr,
              COALESCE(SUM(system_kw), 0) as totalKw
       FROM quotations`
    )
    .get() as { total: number; pipelinePkr: number; totalKw: number };

  const users = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.city, u.phone, u.created_at,
              (SELECT COUNT(*) FROM meter_readings r WHERE r.user_id = u.id) as readingsCount,
              (SELECT COUNT(*) FROM quotations q WHERE q.user_id = u.id) as quotationsCount
       FROM users u
       ORDER BY u.id DESC`
    )
    .all() as Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    city: string;
    phone: string;
    created_at: string;
    readingsCount: number;
    quotationsCount: number;
  }>;

  const inquiries = db
    .prepare(
      'SELECT id, name, phone, email, monthly_units as monthlyUnits, message, created_at as createdAt FROM contact_inquiries ORDER BY id DESC LIMIT 20'
    )
    .all();

  res.json({
    overview: {
      usersCount,
      platesCount,
      readingsCount,
      inquiriesCount,
      quotationsTotal: quoteTotals.total,
      pipelinePkr: Math.round(quoteTotals.pipelinePkr),
      totalKw: Number(quoteTotals.totalKw.toFixed(1)),
    },
    quotationsByStatus: statusRows,
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      city: u.city,
      phone: u.phone,
      createdAt: u.created_at,
      readingsCount: u.readingsCount,
      quotationsCount: u.quotationsCount,
    })),
    inquiries,
  });
});

export default router;
