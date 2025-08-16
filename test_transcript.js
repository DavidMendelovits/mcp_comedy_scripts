import { findSimilarContent } from './src/analysis.js';
import { getDatabase } from './src/database.js';

const transcript = `What's up guys? I'm not gonna touch the mic. I feel gross right now.

I didn't even say what I was gonna say, but what do you see?

I ran six miles here for the open mic. The first part of that's very healthy.

Guys, if something's not funny, could you please fake it?

If you're not familiar, faking laughter is a lot like faking an orgasm.

The people who care about me do it.

Just checking, was that real?

Living in New York as an adult, I feel like it's characterized by this moment.

If you're a tourist with your family out here, you're going to see your kid in Times Square,

you're going to snap a photo to commemorate that moment.

But as an adult in New York City, I see a bodega cat, and I take a photo to commemorate that moment.

You know, because the cat's sitting on top of a pile of cliff bars.

Oh my gosh.

I went to rabbinical school for a few months in Israel.

Don't worry, this is before Israel was controversial.

Like 3,000 years ago.`;

async function testTranscriptSearch() {
  console.log('Testing transcript search with your comedy content...\n');
  console.log('Input transcript excerpt:');
  console.log('-'.repeat(50));
  console.log(transcript.substring(0, 200) + '...');
  console.log('-'.repeat(50));
  console.log('\n');

  try {
    // Test vector similarity search
    console.log('Finding similar comedy content using vector similarity...\n');
    const results = await findSimilarContent(transcript, 10);
    
    if (results.length === 0) {
      console.log('No similar content found. The database might be empty.');
      
      // Check if database has any content
      const db = getDatabase();
      const count = db.prepare('SELECT COUNT(*) as count FROM comedy_scripts').get();
      console.log(`\nDatabase contains ${count.count} comedy scripts.`);
      
      if (count.count === 0) {
        console.log('\nPlease run "npm run scrape" first to populate the database with comedy scripts.');
      }
    } else {
      console.log(`Found ${results.length} similar pieces:\n`);
      
      results.forEach((result, i) => {
        console.log(`${i + 1}. ${result.comedian} - ${result.title}`);
        console.log(`   Similarity Score: ${result.similarity_score}`);
        console.log(`   URL: ${result.url}`);
        console.log(`   Content Preview: ${result.chunk_text.substring(0, 150)}...`);
        console.log('');
      });
    }

    // Test with specific keywords
    console.log('\n' + '='.repeat(60));
    console.log('Testing with specific keywords from the transcript...\n');
    
    const keywordTests = [
      'bodega cat New York City',
      'rabbinical school Israel',
      'faking laughter orgasm',
      'open mic comedy'
    ];

    for (const keywords of keywordTests) {
      console.log(`\nSearching for: "${keywords}"`);
      const keywordResults = await findSimilarContent(keywords, 3);
      
      if (keywordResults.length > 0) {
        console.log(`Found ${keywordResults.length} matches:`);
        keywordResults.forEach((result, i) => {
          console.log(`  ${i + 1}. ${result.comedian} - ${result.title} (Score: ${result.similarity_score})`);
        });
      } else {
        console.log('  No matches found');
      }
    }

  } catch (error) {
    console.error('Error during testing:', error);
  }
}

testTranscriptSearch().catch(console.error);