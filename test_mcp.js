import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';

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

async function testMCP() {
  const serverProcess = spawn('node', ['src/server.js'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const transport = new StdioClientTransport({
    command: 'node',
    args: ['src/server.js'],
  });

  const client = new Client(
    {
      name: 'test-client',
      version: '1.0.0',
    },
    {
      capabilities: {},
    }
  );

  try {
    await client.connect(transport);
    console.log('Connected to MCP server');

    // List available tools
    const toolsResponse = await client.request({
      method: 'tools/list',
    });
    console.log('\nAvailable tools:');
    toolsResponse.tools.forEach(tool => {
      console.log(`- ${tool.name}: ${tool.description}`);
    });

    // Test search_by_transcript
    console.log('\n\nTesting search_by_transcript with comedy transcript...\n');
    const searchResult = await client.request({
      method: 'tools/call',
      params: {
        name: 'search_by_transcript',
        arguments: {
          transcript: transcript,
          limit: 5
        }
      }
    });

    console.log('Search Results:');
    console.log(searchResult.content[0].text);

    // Also test regular search
    console.log('\n\nTesting regular search_comedy tool...\n');
    const regularSearch = await client.request({
      method: 'tools/call',
      params: {
        name: 'search_comedy',
        arguments: {
          query: 'New York City bodega cat Times Square',
          limit: 3
        }
      }
    });
    
    console.log('Regular Search Results:');
    console.log(regularSearch.content[0].text);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await client.close();
    serverProcess.kill();
    process.exit(0);
  }
}

testMCP().catch(console.error);