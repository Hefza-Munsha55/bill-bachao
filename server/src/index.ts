import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { initDatabase } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { attachWebSocketServer } from './utils/realtime.js';

const db = initDatabase();
seedDatabase(db);

const app = createApp();
const server = http.createServer(app);
attachWebSocketServer(server);

server.listen(config.port, () => {
  console.log(`⚡ Bill Bachao API listening on http://localhost:${config.port}`);
  console.log(`   WebSocket notifications ready at ws://localhost:${config.port}/ws`);
});
