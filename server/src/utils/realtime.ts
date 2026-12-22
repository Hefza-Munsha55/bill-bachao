import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from './auth.js';
import { getDb } from '../db/index.js';

interface ClientMeta {
  userId: number;
  role: 'user' | 'admin';
  ws: WebSocket;
}

const clients = new Set<ClientMeta>();
let wss: WebSocketServer | null = null;

export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const token = url.searchParams.get('token');
    if (!token) {
      ws.close(4001, 'Authentication required');
      return;
    }

    try {
      const payload = verifyToken(token);
      const meta: ClientMeta = { userId: payload.sub, role: payload.role, ws };
      clients.add(meta);

      ws.send(JSON.stringify({ event: 'connected', data: { userId: payload.sub } }));

      ws.on('close', () => {
        clients.delete(meta);
      });
      ws.on('error', () => {
        clients.delete(meta);
      });
    } catch {
      ws.close(4002, 'Invalid token');
    }
  });

  return wss;
}

export function createAndPushNotification(params: {
  userId: number;
  type: 'info' | 'warning' | 'success';
  title: string;
  message: string;
}): void {
  const db = getDb();
  const result = db
    .prepare(
      'INSERT INTO notifications (user_id, type, title, message, is_read) VALUES (?, ?, ?, ?, 0)'
    )
    .run(params.userId, params.type, params.title, params.message);

  const notification = db
    .prepare('SELECT id, user_id, type, title, message, is_read, created_at FROM notifications WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown> | undefined;

  if (!notification) return;

  const payload = JSON.stringify({ event: 'notification', data: notification });
  for (const client of clients) {
    if (client.userId === params.userId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

export function notifyAdmins(params: {
  type: 'info' | 'warning' | 'success';
  title: string;
  message: string;
}): void {
  const db = getDb();
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: number }>;
  for (const admin of admins) {
    createAndPushNotification({ userId: admin.id, ...params });
  }
}

export function closeWebSocketServer(): void {
  for (const client of clients) {
    client.ws.close();
  }
  clients.clear();
  wss?.close();
  wss = null;
}
