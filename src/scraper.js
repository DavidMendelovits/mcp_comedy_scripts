import { chromium } from 'playwright';
import { getDatabase } from './database.js';
import { generateEmbedding, generateSimpleEmbedding } from './embeddings.js';

const BASE_URL = 'https://scrapsfromtheloft.com/stand-up-comedy-scripts/';

export async function scrapeComedyScripts() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const db = getDatabase();
  
  try {
    // Navigate to main page
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    
    // Get all script links
    const scriptLinks = await page.evaluate(() => {
      // script format: https://scrapsfromtheloft.com/comedy/paul-mooney-piece-mind-godbless-america-transcript/
      return Array.from(document.querySelectorAll('a[href*="/comedy/"]'))
        .map(a => ({
          url: a.href,
          text: a.textContent.trim()
        }))
        .filter(link => {
          // Only include links that end with -transcript/ or contain transcript in the URL
          return link.url && 
                 !link.url.includes('#') && 
                 (link.url.includes('-transcript') || link.url.includes('/comedy/')) &&
                 link.url !== 'https://scrapsfromtheloft.com/comedy/' &&
                 !link.url.includes('/page/');
        })
        .filter((link, index, array) => {
          // Remove duplicates
          return array.findIndex(l => l.url === link.url) === index;
        });
    });

    console.log(`Found ${scriptLinks.length} script links`);

    // Log first few links to check they're correct
    console.log('Sample links:');
    scriptLinks.slice(0, 5).forEach(link => console.log(link.url));
    
    // Scrape each script (limit to first 10 for testing)
    const linksToScrape = scriptLinks;
    console.log(linksToScrape)

    for (const link of linksToScrape) {
      await scrapeIndividualScript(page, link.url, db);
      // Rate limiting
      await page.waitForTimeout(2000);
    }

  } finally {
    await browser.close();
  }
}

async function scrapeIndividualScript(page, url, db) {
  try {
    console.log(`Scraping: ${url}`);
    await page.goto(url, { waitUntil: 'networkidle' });

    const scriptData = await page.evaluate(() => {
      // Extract comedian name from title or content
      const title = document.querySelector('h1')?.textContent || '';
      
      // Try multiple selectors for content
      let content = '';
      const selectors = ['.entry-content', '.post-content', 'main', 'article', '.content'];
      
      for (const selector of selectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim().length > 100) {
          content = element.textContent.trim();
          break;
        }
      }
      
      // If still no content, try the entire body as fallback
      if (!content || content.length < 100) {
        content = document.body.textContent.trim();
      }
      
      // Try to extract comedian name from title
      const comedianMatch = title.match(/^([^:–-]+)/);
      const comedian = comedianMatch ? comedianMatch[1].trim() : 'Unknown';
      
      // Extract year if present
      const yearMatch = content.match(/\b(19|20)\d{2}\b/);
      const year = yearMatch ? parseInt(yearMatch[0]) : null;

      return {
        comedian,
        title,
        full_text: content,
        year,
        content_length: content.length
      };
    });

    // Store in database
    const result = db.prepare(
      `INSERT OR IGNORE INTO comedy_scripts (comedian, title, url, full_text, year) 
       VALUES (?, ?, ?, ?, ?)`
    ).run(scriptData.comedian, scriptData.title, url, scriptData.full_text, scriptData.year);

    if (result.lastInsertRowid) {
      // Create chunks for embedding
      await createChunksWithEmbeddings(db, result.lastInsertRowid, scriptData.full_text);
      console.log(`✓ Stored: ${scriptData.comedian} - ${scriptData.title} (${scriptData.content_length} chars)`);
    } else {
      console.log(`⊘ Already exists: ${url} (${scriptData.content_length} chars)`);
    }

  } catch (error) {
    console.error(`Error scraping ${url}:`, error.message);
  }
}

async function createChunksWithEmbeddings(db, scriptId, text) {
  // Split text into chunks of ~500 words
  const chunks = chunkText(text, 500);
  
  for (let i = 0; i < chunks.length; i++) {
    // Insert chunk
    const chunkResult = db.prepare(
      `INSERT INTO script_chunks (script_id, chunk_text, chunk_index) VALUES (?, ?, ?)`
    ).run(scriptId, chunks[i], i);
    
    // Generate and store embedding
    // Using simple embedding for development - switch to generateEmbedding for production
    const embedding = generateSimpleEmbedding(chunks[i]);
    
    // Insert embedding into virtual table
    const embeddingResult = db.prepare(
      `INSERT INTO chunk_embeddings (embedding) VALUES (?)`
    ).run(JSON.stringify(embedding));
    
    // Create mapping between chunk and embedding
    db.prepare(
      `INSERT INTO chunk_embedding_map (chunk_id, embedding_rowid) VALUES (?, ?)`
    ).run(chunkResult.lastInsertRowid, embeddingResult.lastInsertRowid);
  }
}

function chunkText(text, maxWords) {
  const words = text.split(/\s+/);
  const chunks = [];
  
  for (let i = 0; i < words.length; i += maxWords) {
    chunks.push(words.slice(i, i + maxWords).join(' '));
  }
  
  return chunks;
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  scrapeComedyScripts().then(() => {
    console.log('Scraping complete!');
    process.exit(0);
  }).catch(console.error);
}