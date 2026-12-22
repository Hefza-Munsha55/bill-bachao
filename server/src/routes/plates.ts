import { Router } from 'express';
import { getDb } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { plateCreateSchema, plateUpdateSchema } from '../utils/validators.js';

const router = Router();

interface PlateRow {
  id: number;
  brand: string;
  model: string;
  wattage: number;
  price_pkr: number;
  panel_type: string;
  efficiency: number;
  warranty_years: number;
  sqft_per_plate: number;
  stock_qty: number;
  in_stock: number;
  created_at: string;
  updated_at: string;
}

function mapPlate(row: PlateRow) {
  return {
    id: row.id,
    brand: row.brand,
    model: row.model,
    wattage: row.wattage,
    pricePkr: row.price_pkr,
    pricePerWatt: Number((row.price_pkr / row.wattage).toFixed(2)),
    panelType: row.panel_type,
    efficiency: row.efficiency,
    warrantyYears: row.warranty_years,
    sqftPerPlate: row.sqft_per_plate,
    stockQty: row.stock_qty,
    inStock: Boolean(row.in_stock),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Public browse with search, filter & sort
router.get('/', (req, res) => {
  const db = getDb();
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
  const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
  const inStockOnly = req.query.inStock === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'price_asc';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    clauses.push('(LOWER(brand) LIKE ? OR LOWER(model) LIKE ? OR LOWER(panel_type) LIKE ?)');
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like);
  }
  if (type && type !== 'all') {
    clauses.push('panel_type = ?');
    params.push(type);
  }
  if (brand && brand !== 'all') {
    clauses.push('brand = ?');
    params.push(brand);
  }
  if (inStockOnly) {
    clauses.push('in_stock = 1');
  }

  let orderBy = 'price_pkr ASC';
  switch (sort) {
    case 'price_desc':
      orderBy = 'price_pkr DESC';
      break;
    case 'watt_desc':
      orderBy = 'wattage DESC';
      break;
    case 'eff_desc':
      orderBy = 'efficiency DESC';
      break;
    case 'ppw_asc':
      orderBy = '(CAST(price_pkr AS REAL) / wattage) ASC';
      break;
    default:
      orderBy = 'price_pkr ASC';
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM plates ${where} ORDER BY ${orderBy}`)
    .all(...params) as unknown as PlateRow[];

  res.json({ plates: rows.map(mapPlate) });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid plate ID.' });
    return;
  }
  const db = getDb();
  const row = db.prepare('SELECT * FROM plates WHERE id = ?').get(id) as PlateRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Solar plate not found.' });
    return;
  }
  res.json({ plate: mapPlate(row) });
});

// Admin only: Create plate
router.post('/', requireAuth, requireRole('admin'), validateBody(plateCreateSchema), (req, res) => {
  const db = getDb();
  const p = req.body;
  const result = db
    .prepare(
      `INSERT INTO plates (brand, model, wattage, price_pkr, panel_type, efficiency, warranty_years, sqft_per_plate, stock_qty, in_stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      p.brand,
      p.model,
      p.wattage,
      p.pricePkr,
      p.panelType,
      p.efficiency,
      p.warrantyYears,
      p.sqftPerPlate,
      p.stockQty,
      p.inStock ? 1 : 0
    );

  const created = db
    .prepare('SELECT * FROM plates WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as PlateRow;

  res.status(201).json({ plate: mapPlate(created) });
});

// Admin only: Update plate
router.put('/:id', requireAuth, requireRole('admin'), validateBody(plateUpdateSchema), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid plate ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT * FROM plates WHERE id = ?').get(id) as PlateRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Solar plate not found.' });
    return;
  }

  const p = req.body;
  db.prepare(
    `UPDATE plates
     SET brand = ?, model = ?, wattage = ?, price_pkr = ?, panel_type = ?, efficiency = ?,
         warranty_years = ?, sqft_per_plate = ?, stock_qty = ?, in_stock = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    p.brand ?? existing.brand,
    p.model ?? existing.model,
    p.wattage ?? existing.wattage,
    p.pricePkr ?? existing.price_pkr,
    p.panelType ?? existing.panel_type,
    p.efficiency ?? existing.efficiency,
    p.warrantyYears ?? existing.warranty_years,
    p.sqftPerPlate ?? existing.sqft_per_plate,
    p.stockQty ?? existing.stock_qty,
    typeof p.inStock === 'boolean' ? (p.inStock ? 1 : 0) : existing.in_stock,
    id
  );

  const updated = db.prepare('SELECT * FROM plates WHERE id = ?').get(id) as unknown as PlateRow;
  res.json({ plate: mapPlate(updated) });
});

// Admin only: Delete plate
router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid plate ID.' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT id FROM plates WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Solar plate not found.' });
    return;
  }

  const linked = db
    .prepare('SELECT COUNT(*) as count FROM quotations WHERE plate_id = ?')
    .get(id) as { count: number };

  if (linked.count > 0) {
    res.status(409).json({
      error: `Cannot delete this plate because ${linked.count} quotation(s) reference it. Mark it out of stock instead.`,
    });
    return;
  }

  db.prepare('DELETE FROM plates WHERE id = ?').run(id);
  res.json({ message: 'Solar plate deleted successfully.' });
});

export default router;
