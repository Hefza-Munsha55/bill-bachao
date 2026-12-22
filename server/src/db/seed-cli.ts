import { closeDb, initDatabase } from './index.js';
import { seedDatabase } from './seed.js';

const db = initDatabase();
seedDatabase(db);
console.log('Seeded Bill Bachao SQLite database successfully.');
closeDb();
