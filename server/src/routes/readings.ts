import { Router } from 'express';
import { getDb } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { calculateWapdaBill } from '../utils/solar.js';
import { createAndPushNotification } from '../utils/realtime.js';
import { readingCreateSchema, readingUpdateSchema } from '../utils/validators.js';

const router = Router();

interface ReadingRow {
  id: number;
  user_id: number;
  user_name?: string;
  label: string;
  previous_reading: number;
  current_reading: number;
  units_consumed: number;
  estimated_bill_pkr: number;
  slab_status: 'safe' | 'moderate' | 'overuse' | 'heavy';
  reading_month: string;
  photo_url: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapReading(row: ReadingRow) {
  const bill = calculateWapdaBill(row.units_consumed);
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    label: row.label,
    previousReading: row.previous_reading,
    currentReading: row.current_reading,
    unitsConsumed: row.units_consumed,
    estimatedBillPkr: row.estimated_bill_pkr,
    slabStatus: row.slab_status,
    readingMonth: row.reading_month,
    photoUrl: row.photo_url,
    notes: row.notes,
    slabBreakdown: bill.breakdown,
    avgRatePkr: bill.avgRatePkr,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const isAdmin = req.user!.role === 'admin' && req.query.scope === 'all';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (!isAdmin) {
    clauses.push('r.user_id = ?');
    params.push(req.user!.id);
  }
  if (search) {
    clauses.push('(LOWER(r.label) LIKE ? OR LOWER(r.notes) LIKE ?)');
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like);
  }
  if (status && status !== 'all') {
    clauses.push('r.slab_status = ?');
    params.push(status);
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    clauses.push('r.reading_month = ?');
    params.push(month);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT r.*, u.name as user_name
       FROM meter_readings r
       JOIN users u ON u.id = r.user_id
       ${where}
       ORDER BY r.reading_month DESC, r.id DESC`
    )
    .all(...params) as unknown as ReadingRow[];

  res.json({ readings: rows.map(mapReading) });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reading ID.' });
    return;
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT r.*, u.name as user_name
       FROM meter_readings r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`
    )
    .get(id) as ReadingRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Meter reading not found.' });
    return;
  }
  if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you cannot view another user’s reading.' });
    return;
  }

  res.json({ reading: mapReading(row) });
});

router.post('/', validateBody(readingCreateSchema), (req, res) => {
  const db = getDb();
  const { label, previousReading, currentReading, readingMonth, notes, photoUrl } = req.body;
  const unitsConsumed = Number((currentReading - previousReading).toFixed(2));
  const bill = calculateWapdaBill(unitsConsumed);

  const result = db
    .prepare(
      `INSERT INTO meter_readings (user_id, label, previous_reading, current_reading, units_consumed, estimated_bill_pkr, slab_status, reading_month, photo_url, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      label,
      previousReading,
      currentReading,
      unitsConsumed,
      bill.billPkr,
      bill.slabStatus,
      readingMonth,
      photoUrl ?? null,
      notes ?? ''
    );

  const created = db
    .prepare(
      `SELECT r.*, u.name as user_name
       FROM meter_readings r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`
    )
    .get(Number(result.lastInsertRowid)) as unknown as ReadingRow;

  if (unitsConsumed > 300) {
    createAndPushNotification({
      userId: req.user!.id,
      type: 'warning',
      title: `Overuse Slab Alert (${unitsConsumed} units)`,
      message: `Your ${readingMonth} reading crossed 300 units (est. Rs ${bill.billPkr.toLocaleString()}). Run the Solar Calculator to check your savings.`,
    });
  }

  res.status(201).json({ reading: mapReading(created) });
});

router.put('/:id', validateBody(readingUpdateSchema), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reading ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT * FROM meter_readings WHERE id = ?').get(id) as ReadingRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Meter reading not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you cannot edit another user’s reading.' });
    return;
  }

  const previousReading = req.body.previousReading ?? existing.previous_reading;
  const currentReading = req.body.currentReading ?? existing.current_reading;
  if (currentReading < previousReading) {
    res.status(400).json({
      error: 'Validation failed',
      fieldErrors: { currentReading: 'Current reading must be greater than or equal to previous reading' },
    });
    return;
  }

  const unitsConsumed = Number((currentReading - previousReading).toFixed(2));
  const bill = calculateWapdaBill(unitsConsumed);

  db.prepare(
    `UPDATE meter_readings
     SET label = ?, previous_reading = ?, current_reading = ?, units_consumed = ?,
         estimated_bill_pkr = ?, slab_status = ?, reading_month = ?, photo_url = ?, notes = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    req.body.label ?? existing.label,
    previousReading,
    currentReading,
    unitsConsumed,
    bill.billPkr,
    bill.slabStatus,
    req.body.readingMonth ?? existing.reading_month,
    req.body.photoUrl !== undefined ? req.body.photoUrl : existing.photo_url,
    req.body.notes ?? existing.notes,
    id
  );

  const updated = db
    .prepare(
      `SELECT r.*, u.name as user_name
       FROM meter_readings r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`
    )
    .get(id) as unknown as ReadingRow;

  res.json({ reading: mapReading(updated) });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reading ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT id, user_id FROM meter_readings WHERE id = ?').get(id) as
    | { id: number; user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Meter reading not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you cannot delete another user’s reading.' });
    return;
  }

  db.prepare('DELETE FROM meter_readings WHERE id = ?').run(id);
  res.json({ message: 'Meter reading deleted successfully.' });
});

export default router;
