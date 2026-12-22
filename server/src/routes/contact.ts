import { Router } from 'express';
import { getDb } from '../db/index.js';
import { validateBody } from '../middleware/validate.js';
import { notifyAdmins } from '../utils/realtime.js';
import { contactSchema } from '../utils/validators.js';

const router = Router();

router.post('/', validateBody(contactSchema), (req, res) => {
  const db = getDb();
  const { name, phone, email, monthlyUnits, message } = req.body;

  const result = db
    .prepare(
      `INSERT INTO contact_inquiries (name, phone, email, monthly_units, message)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(name, phone ?? '', email ?? '', monthlyUnits ?? null, message);

  notifyAdmins({
    type: 'info',
    title: 'New Contact Inquiry',
    message: `${name} sent an inquiry${monthlyUnits ? ` (${monthlyUnits} units/mo)` : ''}.`,
  });

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    message: 'Thank you! Your inquiry has been saved. Our Gujranwala team will contact you shortly.',
  });
});

export default router;
