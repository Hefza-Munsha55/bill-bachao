import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
  city: z.string().trim().min(2, 'City is required').max(60),
  phone: z.string().trim().max(25).optional(),
});

export const readingFormSchema = z
  .object({
    label: z.string().trim().min(2, 'Meter label must be at least 2 characters').max(80),
    previousReading: z.coerce.number().min(0, 'Previous reading cannot be negative'),
    currentReading: z.coerce.number().min(0, 'Current reading cannot be negative'),
    readingMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Select a valid month (YYYY-MM)'),
    notes: z.string().trim().max(400).optional(),
  })
  .refine((d) => d.currentReading >= d.previousReading, {
    message: 'Current reading must be greater than or equal to previous reading',
    path: ['currentReading'],
  });

export const plateFormSchema = z.object({
  brand: z.string().trim().min(2, 'Brand is required').max(60),
  model: z.string().trim().min(2, 'Model is required').max(80),
  wattage: z.coerce.number().int().min(100, 'Min 100W').max(1200, 'Max 1200W'),
  pricePkr: z.coerce.number().int().min(5000, 'Min Rs 5,000').max(500000),
  panelType: z.enum(['N-Type', 'Hi-MO 6', 'TopCon', 'Vertex', 'Mono PERC', 'Bifacial']),
  efficiency: z.coerce.number().min(14, 'Min 14%').max(30, 'Max 30%'),
  warrantyYears: z.coerce.number().int().min(5, 'Min 5 yrs').max(35, 'Max 35 yrs'),
  sqftPerPlate: z.coerce.number().min(10).max(50),
  stockQty: z.coerce.number().int().min(0).max(100000),
  inStock: z.boolean(),
});

export const quotationFormSchema = z.object({
  plateId: z.coerce.number().int().positive('Select a solar panel'),
  unitsPerMonth: z.coerce
    .number()
    .min(50, 'Enter at least 50 units/month')
    .max(20000, 'Max 20,000 units/month'),
  customerNotes: z.string().trim().max(500).optional(),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  monthlyUnits: z.union([z.literal(''), z.coerce.number().min(0).max(50000)]).optional(),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(1000),
});

export function extractZodErrors(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!map[key]) map[key] = issue.message;
  }
  return map;
}
