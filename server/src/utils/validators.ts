import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  city: z.string().trim().min(2).max(60).optional().default('Gujranwala'),
  phone: z.string().trim().max(25).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const plateCreateSchema = z.object({
  brand: z.string().trim().min(2, 'Brand is required').max(60),
  model: z.string().trim().min(2, 'Model is required').max(80),
  wattage: z.coerce.number().int().min(100, 'Wattage must be at least 100W').max(1200),
  pricePkr: z.coerce.number().int().min(5000, 'Price must be at least Rs 5,000').max(500000),
  panelType: z.enum(['N-Type', 'Hi-MO 6', 'TopCon', 'Vertex', 'Mono PERC', 'Bifacial']),
  efficiency: z.coerce.number().min(14).max(30),
  warrantyYears: z.coerce.number().int().min(5).max(35),
  sqftPerPlate: z.coerce.number().min(10).max(50).optional().default(20),
  stockQty: z.coerce.number().int().min(0).max(100000).optional().default(50),
  inStock: z.boolean().optional().default(true),
});

export const plateUpdateSchema = plateCreateSchema.partial();

export const readingCreateSchema = z
  .object({
    label: z.string().trim().min(2, 'Label is required').max(80),
    previousReading: z.coerce.number().min(0, 'Previous reading cannot be negative'),
    currentReading: z.coerce.number().min(0, 'Current reading cannot be negative'),
    readingMonth: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'),
    notes: z.string().trim().max(400).optional().default(''),
    photoUrl: z.string().trim().max(300).optional().nullable(),
  })
  .refine((data) => data.currentReading >= data.previousReading, {
    message: 'Current reading must be greater than or equal to previous reading',
    path: ['currentReading'],
  });

export const readingUpdateSchema = z
  .object({
    label: z.string().trim().min(2).max(80).optional(),
    previousReading: z.coerce.number().min(0).optional(),
    currentReading: z.coerce.number().min(0).optional(),
    readingMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM').optional(),
    notes: z.string().trim().max(400).optional(),
    photoUrl: z.string().trim().max(300).optional().nullable(),
  });

export const quotationCreateSchema = z.object({
  plateId: z.coerce.number().int().positive('Please select a solar plate'),
  readingId: z.coerce.number().int().positive().optional().nullable(),
  unitsPerMonth: z.coerce
    .number()
    .min(50, 'Monthly units must be at least 50 kWh')
    .max(20000, 'Monthly units cannot exceed 20,000 kWh'),
  customerNotes: z.string().trim().max(500).optional().default(''),
});

export const quotationUpdateSchema = z.object({
  plateId: z.coerce.number().int().positive().optional(),
  unitsPerMonth: z.coerce.number().min(50).max(20000).optional(),
  customerNotes: z.string().trim().max(500).optional(),
  status: z.enum(['pending', 'reviewed', 'approved', 'rejected']).optional(),
  adminNotes: z.string().trim().max(500).optional(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  phone: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  monthlyUnits: z.coerce.number().min(0).max(50000).optional().nullable(),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(1000),
});
