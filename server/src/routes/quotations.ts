import { Router } from 'express';
import { getDb } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { calculateSolarSystem } from '../utils/solar.js';
import { createAndPushNotification, notifyAdmins } from '../utils/realtime.js';
import { quotationCreateSchema, quotationUpdateSchema } from '../utils/validators.js';

const router = Router();

interface QuotationJoinedRow {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_city: string;
  user_phone: string;
  plate_id: number;
  plate_brand: string;
  plate_model: string;
  plate_wattage: number;
  plate_price_pkr: number;
  reading_id: number | null;
  reading_month: string | null;
  units_per_month: number;
  system_kw: number;
  plates_count: number;
  estimated_cost_pkr: number;
  monthly_saving_pkr: number;
  roi_years: number;
  roof_sqft: number;
  trees_saved_year: number;
  status: 'pending' | 'reviewed' | 'approved' | 'rejected';
  customer_notes: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
}

const SELECT_JOINED = `
  SELECT q.*,
         u.name as user_name, u.email as user_email, u.city as user_city, u.phone as user_phone,
         p.brand as plate_brand, p.model as plate_model, p.wattage as plate_wattage, p.price_pkr as plate_price_pkr,
         r.reading_month as reading_month
  FROM quotations q
  JOIN users u ON u.id = q.user_id
  JOIN plates p ON p.id = q.plate_id
  LEFT JOIN meter_readings r ON r.id = q.reading_id
`;

function mapQuotation(row: QuotationJoinedRow) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    userCity: row.user_city,
    userPhone: row.user_phone,
    plateId: row.plate_id,
    plateBrand: row.plate_brand,
    plateModel: row.plate_model,
    plateWattage: row.plate_wattage,
    platePricePkr: row.plate_price_pkr,
    readingId: row.reading_id,
    readingMonth: row.reading_month,
    unitsPerMonth: row.units_per_month,
    systemKw: row.system_kw,
    platesCount: row.plates_count,
    estimatedCostPkr: row.estimated_cost_pkr,
    monthlySavingPkr: row.monthly_saving_pkr,
    roiYears: row.roi_years,
    roofSqft: row.roof_sqft,
    treesSavedYear: row.trees_saved_year,
    status: row.status,
    customerNotes: row.customer_notes,
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const viewAll = req.user!.role === 'admin' && req.query.scope !== 'mine';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (!viewAll) {
    clauses.push('q.user_id = ?');
    params.push(req.user!.id);
  }
  if (status && status !== 'all') {
    clauses.push('q.status = ?');
    params.push(status);
  }
  if (search) {
    clauses.push(
      '(LOWER(u.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.model) LIKE ? OR LOWER(q.customer_notes) LIKE ?)'
    );
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`${SELECT_JOINED} ${where} ORDER BY q.id DESC`)
    .all(...params) as unknown as QuotationJoinedRow[];

  res.json({ quotations: rows.map(mapQuotation) });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid quotation ID.' });
    return;
  }
  const db = getDb();
  const row = db
    .prepare(`${SELECT_JOINED} WHERE q.id = ?`)
    .get(id) as QuotationJoinedRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Quotation not found.' });
    return;
  }
  if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you cannot access another user’s quotation.' });
    return;
  }
  res.json({ quotation: mapQuotation(row) });
});

router.post('/', validateBody(quotationCreateSchema), (req, res) => {
  const db = getDb();
  const { plateId, readingId, unitsPerMonth, customerNotes } = req.body;

  const plate = db
    .prepare('SELECT id, brand, model, wattage, price_pkr, sqft_per_plate FROM plates WHERE id = ?')
    .get(plateId) as
    | { id: number; brand: string; model: string; wattage: number; price_pkr: number; sqft_per_plate: number }
    | undefined;

  if (!plate) {
    res.status(404).json({
      error: 'Selected solar plate does not exist.',
      fieldErrors: { plateId: 'Solar plate not found' },
    });
    return;
  }

  if (readingId) {
    const reading = db
      .prepare('SELECT id, user_id FROM meter_readings WHERE id = ?')
      .get(readingId) as { id: number; user_id: number } | undefined;
    if (!reading) {
      res.status(404).json({ error: 'Linked meter reading not found.' });
      return;
    }
    if (reading.user_id !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: cannot link another user’s meter reading.' });
      return;
    }
  }

  const calc = calculateSolarSystem({
    unitsPerMonth,
    plateWattage: plate.wattage,
    platePricePkr: plate.price_pkr,
    sqftPerPlate: plate.sqft_per_plate,
  });

  const result = db
    .prepare(
      `INSERT INTO quotations (
        user_id, plate_id, reading_id, units_per_month, system_kw, plates_count,
        estimated_cost_pkr, monthly_saving_pkr, roi_years, roof_sqft, trees_saved_year,
        status, customer_notes, admin_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, '')`
    )
    .run(
      req.user!.id,
      plateId,
      readingId ?? null,
      unitsPerMonth,
      calc.systemKw,
      calc.platesCount,
      calc.estimatedCostPkr,
      calc.monthlySavingPkr,
      calc.roiYears,
      calc.roofSqft,
      calc.treesSavedYear,
      customerNotes ?? ''
    );

  const created = db
    .prepare(`${SELECT_JOINED} WHERE q.id = ?`)
    .get(Number(result.lastInsertRowid)) as unknown as QuotationJoinedRow;

  notifyAdmins({
    type: 'info',
    title: 'New Solar Quotation',
    message: `${req.user!.name} requested a ${calc.systemKw} kW quotation using ${plate.brand} ${plate.model}.`,
  });

  res.status(201).json({ quotation: mapQuotation(created) });
});

router.put('/:id', validateBody(quotationUpdateSchema), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid quotation ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT * FROM quotations WHERE id = ?').get(id) as
    | {
        id: number;
        user_id: number;
        plate_id: number;
        units_per_month: number;
        status: string;
        customer_notes: string;
        admin_notes: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Quotation not found.' });
    return;
  }

  const isAdmin = req.user!.role === 'admin';
  const isOwner = existing.user_id === req.user!.id;
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Forbidden: you cannot update another user’s quotation.' });
    return;
  }

  if (!isAdmin && (req.body.status !== undefined || req.body.adminNotes !== undefined)) {
    res.status(403).json({ error: 'Forbidden: only admins can change quotation status or admin notes.' });
    return;
  }

  const nextPlateId = req.body.plateId ?? existing.plate_id;
  const nextUnits = req.body.unitsPerMonth ?? existing.units_per_month;
  const nextStatus = isAdmin ? (req.body.status ?? existing.status) : existing.status;
  const nextCustomerNotes = req.body.customerNotes ?? existing.customer_notes;
  const nextAdminNotes = isAdmin ? (req.body.adminNotes ?? existing.admin_notes) : existing.admin_notes;

  const plate = db
    .prepare('SELECT id, brand, model, wattage, price_pkr, sqft_per_plate FROM plates WHERE id = ?')
    .get(nextPlateId) as
    | { id: number; brand: string; model: string; wattage: number; price_pkr: number; sqft_per_plate: number }
    | undefined;
  if (!plate) {
    res.status(404).json({ error: 'Selected solar plate does not exist.' });
    return;
  }

  const calc = calculateSolarSystem({
    unitsPerMonth: nextUnits,
    plateWattage: plate.wattage,
    platePricePkr: plate.price_pkr,
    sqftPerPlate: plate.sqft_per_plate,
  });

  db.prepare(
    `UPDATE quotations
     SET plate_id = ?, units_per_month = ?, system_kw = ?, plates_count = ?,
         estimated_cost_pkr = ?, monthly_saving_pkr = ?, roi_years = ?, roof_sqft = ?,
         trees_saved_year = ?, status = ?, customer_notes = ?, admin_notes = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextPlateId,
    nextUnits,
    calc.systemKw,
    calc.platesCount,
    calc.estimatedCostPkr,
    calc.monthlySavingPkr,
    calc.roiYears,
    calc.roofSqft,
    calc.treesSavedYear,
    nextStatus,
    nextCustomerNotes,
    nextAdminNotes,
    id
  );

  const updated = db
    .prepare(`${SELECT_JOINED} WHERE q.id = ?`)
    .get(id) as unknown as QuotationJoinedRow;

  if (isAdmin && req.body.status && req.body.status !== existing.status) {
    createAndPushNotification({
      userId: existing.user_id,
      type: req.body.status === 'approved' ? 'success' : req.body.status === 'rejected' ? 'warning' : 'info',
      title: `Quotation ${req.body.status.charAt(0).toUpperCase() + req.body.status.slice(1)}`,
      message: `Your ${calc.systemKw} kW ${plate.brand} quotation is now marked as ${req.body.status}.`,
    });
  }

  res.json({ quotation: mapQuotation(updated) });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid quotation ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT id, user_id FROM quotations WHERE id = ?').get(id) as
    | { id: number; user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Quotation not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you cannot delete another user’s quotation.' });
    return;
  }

  db.prepare('DELETE FROM quotations WHERE id = ?').run(id);
  res.json({ message: 'Quotation deleted successfully.' });
});

export default router;
