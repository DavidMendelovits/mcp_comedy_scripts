import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';

export function initDatabase() {
  const db = new Database('./data/comedy.db');
  
  // Load vector extension
  sqliteVec.load(db);

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS comedy_scripts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comedian TEXT NOT NULL,
      title TEXT,
      url TEXT UNIQUE NOT NULL,
      full_text TEXT,
      year INTEGER,
      scraped_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS script_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      script_id INTEGER NOT NULL,
      chunk_text TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      FOREIGN KEY (script_id) REFERENCES comedy_scripts(id)
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS chunk_embeddings USING vec0(
      embedding FLOAT[1024]
    );

    CREATE TABLE IF NOT EXISTS chunk_embedding_map (
      chunk_id INTEGER PRIMARY KEY,
      embedding_rowid INTEGER,
      FOREIGN KEY (chunk_id) REFERENCES script_chunks(id)
    );

    CREATE TABLE IF NOT EXISTS script_analytics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      script_id INTEGER UNIQUE NOT NULL,
      word_count INTEGER,
      unique_words INTEGER,
      avg_sentence_length FLOAT,
      vocabulary_richness FLOAT,
      themes TEXT,
      FOREIGN KEY (script_id) REFERENCES comedy_scripts(id)
    );

    CREATE INDEX IF NOT EXISTS idx_comedian ON comedy_scripts(comedian);
    CREATE INDEX IF NOT EXISTS idx_script_chunks ON script_chunks(script_id);
  `);

  return db;
}

export function getDatabase() {
  return initDatabase();
}