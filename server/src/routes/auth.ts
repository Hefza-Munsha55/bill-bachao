import { Router } from 'express';
import { getDb } from '../db/index.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { hashPassword, signToken, verifyPassword } from '../utils/auth.js';
import { loginSchema, registerSchema } from '../utils/validators.js';

const router = Router();

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: 'user' | 'admin';
  city: string;
  phone: string;
  created_at: string;
}

function serializeUser(row: Omit<UserRow, 'password_hash'>) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    city: row.city,
    phone: row.phone,
    createdAt: row.created_at,
  };
}

function setAuthCookie(res: Parameters<Parameters<typeof router.post>[1]>[1], token: string) {
  res.cookie('bb_token', token, {
    httpOnly: true,
    sameSite: config.isProd ? 'none' : 'lax',
    secure: config.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

router.post('/register', validateBody(registerSchema), (req, res) => {
  const db = getDb();
  const { name, email, password, city, phone } = req.body;

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({
      error: 'An account with this email already exists.',
      fieldErrors: { email: 'Email is already registered' },
    });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, city, phone)
       VALUES (?, ?, ?, 'user', ?, ?)`
    )
    .run(name, email, passwordHash, city, phone);

  const user = db
    .prepare('SELECT id, name, email, role, city, phone, created_at FROM users WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Omit<UserRow, 'password_hash'>;

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  setAuthCookie(res, token);
  res.status(201).json({ token, user: serializeUser(user) });
});

router.post('/login', validateBody(loginSchema), (req, res) => {
  const db = getDb();
  const { email, password } = req.body;

  const user = db
    .prepare('SELECT id, name, email, password_hash, role, city, phone, created_at FROM users WHERE email = ?')
    .get(email) as UserRow | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  setAuthCookie(res, token);
  res.json({
    token,
    user: serializeUser({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: user.city,
      phone: user.phone,
      created_at: user.created_at,
    }),
  });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('bb_token', {
    httpOnly: true,
    sameSite: config.isProd ? 'none' : 'lax',
    secure: config.isProd,
    path: '/',
  });
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, email, role, city, phone, created_at FROM users WHERE id = ?')
    .get(req.user!.id) as Omit<UserRow, 'password_hash'> | undefined;

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({ user: serializeUser(user) });
});

export default router;
