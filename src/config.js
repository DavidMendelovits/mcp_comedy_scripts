import dotenv from 'dotenv';
dotenv.config();

export const config = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  databasePath: process.env.DATABASE_PATH || './data/comedy.db',
  embeddingDimension: 1024 // Anthropic voyage embeddings
};