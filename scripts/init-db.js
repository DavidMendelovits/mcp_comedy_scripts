import { initDatabase } from '../src/database.js';

function setup() {
  console.log('Initializing database...');
  const db = initDatabase();
  console.log('Database initialized successfully!');
  
  // Check if tables exist
  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).all();
  
  console.log('Created tables:', tables.map(t => t.name).join(', '));
  db.close();
}

try {
  setup();
} catch (error) {
  console.error(error);
}