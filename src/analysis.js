import natural from 'natural';
import { getDatabase } from './database.js';
import { generateEmbedding, generateSimpleEmbedding } from './embeddings.js';

const TfIdf = natural.TfIdf;
const sentiment = new natural.SentimentAnalyzer('English', natural.PorterStemmer, 'afinn');

export async function analyzeScript(scriptId) {
  const db = getDatabase();
  
  const script = db.prepare(
    'SELECT * FROM comedy_scripts WHERE id = ?'
  ).get(scriptId);
  
  if (!script) return null;

  const text = script.full_text;
  const tokens = natural.WordTokenizer.tokenize(text);
  const uniqueWords = new Set(tokens.map(t => t.toLowerCase()));
  
  const analysis = {
    word_count: tokens.length,
    unique_words: uniqueWords.size,
    avg_sentence_length: calculateAvgSentenceLength(text),
    vocabulary_richness: uniqueWords.size / tokens.length,
    themes: extractThemes(text)
  };

  db.prepare(
    `INSERT OR REPLACE INTO script_analytics 
     (script_id, word_count, unique_words, avg_sentence_length, vocabulary_richness, themes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(scriptId, analysis.word_count, analysis.unique_words, 
     analysis.avg_sentence_length, analysis.vocabulary_richness,
     JSON.stringify(analysis.themes));

  return analysis;
}

export async function compareComedians(comedianNames) {
  const db = getDatabase();
  const comparison = {};

  for (const comedian of comedianNames) {
    const scripts = db.prepare(
      'SELECT * FROM comedy_scripts WHERE comedian LIKE ?'
    ).all(`%${comedian}%`);

    if (scripts.length === 0) continue;

    // Combine all scripts for comedian
    const fullText = scripts.map(s => s.full_text).join(' ');
    const tfidf = new TfIdf();
    tfidf.addDocument(fullText);

    comparison[comedian] = {
      script_count: scripts.length,
      total_words: fullText.split(/\s+/).length,
      top_terms: tfidf.listTerms(0).slice(0, 20).map(t => ({
        term: t.term,
        tfidf: t.tfidf
      })),
      avg_sentiment: calculateSentiment(fullText)
    };
  }

  return comparison;
}

export async function findSimilarContent(query, limit = 5) {
  const db = getDatabase();
  // Using simple embedding for development - switch to generateEmbedding for production
  const queryEmbedding = generateSimpleEmbedding(query);
  
  // Use vector similarity search with proper mapping table
  const results = db.prepare(`
    SELECT 
      c.id,
      c.chunk_text,
      s.comedian,
      s.title,
      s.url,
      vec_distance_l2(e.embedding, ?) as distance
    FROM chunk_embeddings e
    JOIN chunk_embedding_map m ON m.embedding_rowid = e.rowid
    JOIN script_chunks c ON c.id = m.chunk_id
    JOIN comedy_scripts s ON s.id = c.script_id
    ORDER BY distance
    LIMIT ?
  `).all(JSON.stringify(queryEmbedding), limit);

  return results.map(result => ({
    comedian: result.comedian,
    title: result.title,
    url: result.url,
    chunk_text: result.chunk_text.substring(0, 500) + '...',
    similarity_score: (1 - result.distance).toFixed(3) // Convert distance to similarity
  }));
}

export async function rankUniqueness(comedian) {
  const db = getDatabase();
  
  // Get all scripts for comedian
  const comedianScripts = db.prepare(
    'SELECT * FROM comedy_scripts WHERE comedian LIKE ?'
  ).all(`%${comedian}%`);
  
  // Get all other scripts
  const otherScripts = db.prepare(
    'SELECT * FROM comedy_scripts WHERE comedian NOT LIKE ?'
  ).all(`%${comedian}%`);
  
  if (comedianScripts.length === 0) return null;

  const tfidf = new TfIdf();
  
  // Add comedian's combined text
  const comedianText = comedianScripts.map(s => s.full_text).join(' ');
  tfidf.addDocument(comedianText);
  
  // Add each other comedian as separate document
  const otherComedians = {};
  otherScripts.forEach(script => {
    if (!otherComedians[script.comedian]) {
      otherComedians[script.comedian] = [];
    }
    otherComedians[script.comedian].push(script.full_text);
  });
  
  Object.values(otherComedians).forEach(texts => {
    tfidf.addDocument(texts.join(' '));
  });
  
  // Get unique terms for target comedian
  const uniqueTerms = tfidf.listTerms(0)
    .filter(term => term.tfidf > 0.01)
    .slice(0, 50);
  
  return {
    comedian,
    uniqueness_score: calculateUniquenessScore(uniqueTerms),
    signature_phrases: uniqueTerms.slice(0, 20).map(t => t.term),
    vocabulary_overlap: calculateVocabularyOverlap(comedianText, Object.values(otherComedians).map(t => t.join(' ')))
  };
}

// Helper functions
function calculateAvgSentenceLength(text) {
  const sentences = text.match(/[.!?]+/g) || [];
  const words = text.split(/\s+/).length;
  return sentences.length > 0 ? words / sentences.length : words;
}

function extractThemes(text) {
  // Simple keyword extraction for themes
  const tfidf = new TfIdf();
  tfidf.addDocument(text);
  
  return tfidf.listTerms(0)
    .filter(t => t.term.length > 4 && t.tfidf > 0.005)
    .slice(0, 10)
    .map(t => t.term);
}

function calculateSentiment(text) {
  const tokens = text.split(/\s+/);
  return sentiment.getSentiment(tokens);
}

function calculateUniquenessScore(uniqueTerms) {
  // Higher score = more unique
  const avgTfidf = uniqueTerms.reduce((sum, t) => sum + t.tfidf, 0) / uniqueTerms.length;
  return Math.min(avgTfidf * 100, 100);
}

function calculateVocabularyOverlap(text1, texts) {
  const vocab1 = new Set(text1.toLowerCase().split(/\s+/));
  let totalOverlap = 0;
  
  texts.forEach(text2 => {
    const vocab2 = new Set(text2.toLowerCase().split(/\s+/));
    const intersection = new Set([...vocab1].filter(x => vocab2.has(x)));
    totalOverlap += intersection.size / vocab1.size;
  });
  
  return totalOverlap / texts.length;
}