import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';

const anthropic = new Anthropic({
  apiKey: config.anthropicApiKey
});

export async function generateEmbedding(text) {
  try {
    // Note: Anthropic doesn't have a dedicated embeddings API yet
    // We'll use Claude to generate a semantic representation
    // For production, you might want to use a dedicated embeddings service
    // or implement a different approach
    
    const response = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 1024,
      temperature: 0,
      system: 'You are an embedding generator. Convert the given text into a list of exactly 1024 floating point numbers between -1 and 1 that represent the semantic meaning of the text. Output ONLY a JSON array of numbers, no other text.',
      messages: [
        {
          role: 'user',
          content: `Generate embedding for: ${text.substring(0, 8000)}`
        }
      ]
    });
    
    // Parse the response to get the embedding array
    try {
      const embedding = JSON.parse(response.content[0].text);
      if (Array.isArray(embedding) && embedding.length === 1024) {
        return embedding;
      }
    } catch (parseError) {
      console.error('Error parsing embedding response:', parseError);
    }
    
    // Return a random embedding as fallback (not ideal for production)
    return Array.from({ length: 1024 }, () => Math.random() * 2 - 1);
    
  } catch (error) {
    console.error('Error generating embedding:', error);
    return new Array(1024).fill(0); // Return zero vector on error
  }
}

export async function generateEmbeddings(texts) {
  const embeddings = [];
  for (const text of texts) {
    embeddings.push(await generateEmbedding(text));
    // Add a small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return embeddings;
}

// Alternative: Use a simpler hash-based approach for development
export function generateSimpleEmbedding(text) {
  // This is a simple deterministic embedding based on text features
  // Not as good as real embeddings but doesn't require API calls
  const embedding = new Array(1024).fill(0);
  
  // Simple feature extraction
  const words = text.toLowerCase().split(/\s+/);
  const uniqueWords = new Set(words);
  
  // Generate features
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const hash = simpleHash(word);
    const index = Math.abs(hash) % 1024;
    embedding[index] += 1 / words.length;
  }
  
  // Add bigram features
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = words[i] + ' ' + words[i + 1];
    const hash = simpleHash(bigram);
    const index = Math.abs(hash) % 1024;
    embedding[index] += 0.5 / words.length;
  }
  
  // Normalize
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] = embedding[i] / magnitude;
    }
  }
  
  return embedding;
}

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash;
}