import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../utils/auth.js';
import { calculateSolarSystem, calculateWapdaBill } from '../utils/solar.js';

export function seedDatabase(db: DatabaseSync): void {
  const userCountRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCountRow.count > 0) {
    return;
  }

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, city, phone)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const adminResult = insertUser.run(
    'Usman Tariq (Admin)',
    'admin@billbachao.pk',
    hashPassword('Admin123!'),
    'admin',
    'Gujranwala',
    '+92 300 1234567'
  );
  const adminId = Number(adminResult.lastInsertRowid);

  const userResult = insertUser.run(
    'Ali Raza',
    'ali@billbachao.pk',
    hashPassword('User123!'),
    'user',
    'Gujranwala',
    '+92 321 7654321'
  );
  const aliId = Number(userResult.lastInsertRowid);

  const user2Result = insertUser.run(
    'Fatima Noor',
    'fatima@billbachao.pk',
    hashPassword('User123!'),
    'user',
    'Lahore',
    '+92 333 9876543'
  );
  const fatimaId = Number(user2Result.lastInsertRowid);

  const platesData = [
    ['Jinko', 'Tiger Neo 585W', 585, 32000, 'N-Type', 22.6, 25, 20, 120],
    ['Longi', 'Hi-MO 6 Explorer', 580, 31500, 'Hi-MO 6', 22.5, 25, 20, 95],
    ['Canadian Solar', 'TOHiKu6 575W', 575, 31000, 'TopCon', 22.2, 25, 20, 80],
    ['JA Solar', 'DeepBlue 4.0 Pro', 580, 30500, 'N-Type', 22.4, 25, 20, 110],
    ['Trina Solar', 'Vertex S+ 585W', 585, 30000, 'Vertex', 22.3, 25, 20, 75],
    ['Sunlife', 'Mono Pro 570W', 570, 29000, 'Mono PERC', 21.6, 20, 20, 60],
    ['Astronergy', 'ASTRO N5 Bifacial', 590, 33500, 'Bifacial', 22.8, 30, 21, 45],
    ['ZNShine', 'ZXM7-SHLDD144', 555, 27800, 'Mono PERC', 21.5, 20, 19, 100],
  ] as const;

  const insertPlate = db.prepare(`
    INSERT INTO plates (brand, model, wattage, price_pkr, panel_type, efficiency, warranty_years, sqft_per_plate, stock_qty, in_stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const plateIds: number[] = [];
  for (const p of platesData) {
    const res = insertPlate.run(...p);
    plateIds.push(Number(res.lastInsertRowid));
  }

  const readingsSeed = [
    { userId: aliId, label: 'Main House Meter', prev: 11200, curr: 11520, month: '2026-07', notes: 'Peak summer AC usage' },
    { userId: aliId, label: 'Main House Meter', prev: 11520, curr: 12180, month: '2026-08', notes: 'Two inverter ACs running' },
    { userId: aliId, label: 'Main House Meter', prev: 12180, curr: 12720, month: '2026-09', notes: 'Slight drop in late Sept' },
    { userId: aliId, label: 'Main House Meter', prev: 12720, curr: 13090, month: '2026-10', notes: 'Moderate autumn bill' },
    { userId: aliId, label: 'Main House Meter', prev: 13090, curr: 13365, month: '2026-11', notes: 'No AC, fan + lights only' },
    { userId: aliId, label: 'Main House Meter', prev: 13365, curr: 13845, month: '2026-12', notes: 'Electric geyser + heater' },
    { userId: fatimaId, label: 'Upper Portion', prev: 4100, curr: 4860, month: '2026-11', notes: 'Heavy slab alert triggered' },
    { userId: fatimaId, label: 'Upper Portion', prev: 4860, curr: 5490, month: '2026-12', notes: 'Looking for 6kW net metering' },
  ];

  const insertReading = db.prepare(`
    INSERT INTO meter_readings (user_id, label, previous_reading, current_reading, units_consumed, estimated_bill_pkr, slab_status, reading_month, photo_url, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
  `);

  const aliReadingIds: number[] = [];
  for (const r of readingsSeed) {
    const units = r.curr - r.prev;
    const bill = calculateWapdaBill(units);
    const res = insertReading.run(
      r.userId,
      r.label,
      r.prev,
      r.curr,
      units,
      bill.billPkr,
      bill.slabStatus,
      r.month,
      r.notes
    );
    if (r.userId === aliId) {
      aliReadingIds.push(Number(res.lastInsertRowid));
    }
  }

  const insertQuote = db.prepare(`
    INSERT INTO quotations (user_id, plate_id, reading_id, units_per_month, system_kw, plates_count, estimated_cost_pkr, monthly_saving_pkr, roi_years, roof_sqft, trees_saved_year, status, customer_notes, admin_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const q1 = calculateSolarSystem({ unitsPerMonth: 600, plateWattage: 585, platePricePkr: 32000, sqftPerPlate: 20 });
  insertQuote.run(
    aliId,
    plateIds[0],
    aliReadingIds[1] ?? null,
    600,
    q1.systemKw,
    q1.platesCount,
    q1.estimatedCostPkr,
    q1.monthlySavingPkr,
    q1.roiYears,
    q1.roofSqft,
    q1.treesSavedYear,
    'approved',
    'Want net metering with 5 kW hybrid inverter on flat roof.',
    'Site survey confirmed for Satellite Town, Gujranwala. Structure quote included.'
  );

  const q2 = calculateSolarSystem({ unitsPerMonth: 480, plateWattage: 580, platePricePkr: 31500, sqftPerPlate: 20 });
  insertQuote.run(
    aliId,
    plateIds[1],
    aliReadingIds[5] ?? null,
    480,
    q2.systemKw,
    q2.platesCount,
    q2.estimatedCostPkr,
    q2.monthlySavingPkr,
    q2.roiYears,
    q2.roofSqft,
    q2.treesSavedYear,
    'pending',
    'Comparing Longi Hi-MO 6 vs Jinko Tiger Neo pricing.',
    ''
  );

  const q3 = calculateSolarSystem({ unitsPerMonth: 760, plateWattage: 585, platePricePkr: 30000, sqftPerPlate: 20 });
  insertQuote.run(
    fatimaId,
    plateIds[4],
    null,
    760,
    q3.systemKw,
    q3.platesCount,
    q3.estimatedCostPkr,
    q3.monthlySavingPkr,
    q3.roiYears,
    q3.roofSqft,
    q3.treesSavedYear,
    'reviewed',
    'Need fast installation before summer.',
    'Engineer assigned. Awaiting net-metering form confirmation.'
  );

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, is_read)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertNotif.run(
    aliId,
    'success',
    'Quotation Approved',
    'Your 5.0 kW Jinko Tiger Neo quotation has been approved by Bill Bachao.',
    0
  );
  insertNotif.run(
    aliId,
    'warning',
    'Overuse Slab Alert (480 units)',
    'December reading crossed 300 units (Rs 48/unit slab). Consider upgrading to solar.',
    0
  );
  insertNotif.run(
    adminId,
    'info',
    'Pending Quotation Review',
    'Ali Raza submitted a new 4.0 kW Longi Hi-MO 6 quotation awaiting approval.',
    0
  );
}
