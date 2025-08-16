import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import {
  analyzeScript,
  compareComedians,
  findSimilarContent,
  rankUniqueness
} from './analysis.js';
import { getDatabase } from './database.js';

const server = new Server(
  {
    name: 'comedy-research',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'search_comedy',
      description: 'Search comedy scripts using semantic similarity',
      inputSchema: {
        type: 'object',
        properties: {
          query: { 
            type: 'string',
            description: 'Search query for finding similar comedy content'
          },
          limit: { 
            type: 'number',
            description: 'Maximum number of results to return',
            default: 5 
          }
        },
        required: ['query']
      }
    },
    {
      name: 'compare_comedians',
      description: 'Compare writing styles and vocabulary between multiple comedians',
      inputSchema: {
        type: 'object',
        properties: {
          comedians: { 
            type: 'array',
            items: { type: 'string' },
            description: 'List of comedian names to compare'
          }
        },
        required: ['comedians']
      }
    },
    {
      name: 'analyze_uniqueness',
      description: 'Analyze how unique a comedian\'s material is compared to others',
      inputSchema: {
        type: 'object',
        properties: {
          comedian: { 
            type: 'string',
            description: 'Name of the comedian to analyze'
          }
        },
        required: ['comedian']
      }
    },
    {
      name: 'list_comedians',
      description: 'List all comedians in the database',
      inputSchema: {
        type: 'object',
        properties: {}
      }
    },
    {
      name: 'get_comedian_scripts',
      description: 'Get all scripts for a specific comedian',
      inputSchema: {
        type: 'object',
        properties: {
          comedian: {
            type: 'string',
            description: 'Name of the comedian'
          }
        },
        required: ['comedian']
      }
    },
    {
      name: 'search_by_transcript',
      description: 'Find similar comedy content by providing a transcript excerpt or joke',
      inputSchema: {
        type: 'object',
        properties: {
          transcript: {
            type: 'string',
            description: 'The transcript text, joke, or content to find similar material for'
          },
          limit: {
            type: 'number',
            description: 'Maximum number of results to return',
            default: 10
          }
        },
        required: ['transcript']
      }
    }
  ]
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === 'search_comedy') {
      const results = await findSimilarContent(args.query, args.limit || 5);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(results, null, 2)
          }
        ]
      };
    }

    if (name === 'compare_comedians') {
      const comparison = await compareComedians(args.comedians);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(comparison, null, 2)
          }
        ]
      };
    }

    if (name === 'analyze_uniqueness') {
      const analysis = await rankUniqueness(args.comedian);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(analysis, null, 2)
          }
        ]
      };
    }

    if (name === 'list_comedians') {
      const db = getDatabase();
      const comedians = db.prepare(
        'SELECT DISTINCT comedian, COUNT(*) as script_count FROM comedy_scripts GROUP BY comedian ORDER BY comedian'
      ).all();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(comedians, null, 2)
          }
        ]
      };
    }

    if (name === 'get_comedian_scripts') {
      const db = getDatabase();
      const scripts = db.prepare(
        'SELECT * FROM comedy_scripts WHERE comedian LIKE ?'
      ).all(`%${args.comedian}%`);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(scripts.map(s => ({
              id: s.id,
              title: s.title,
              url: s.url,
              year: s.year,
              preview: s.full_text.substring(0, 500) + '...'
            })), null, 2)
          }
        ]
      };
    }

    if (name === 'search_by_transcript') {
      const results = await findSimilarContent(args.transcript, args.limit || 10);
      return {
        content: [
          {
            type: 'text',
            text: `# Similar Comedy Content\n\nFound ${results.length} similar pieces:\n\n` +
                  results.map((result, i) => 
                    `## ${i + 1}. ${result.comedian} - ${result.title}\n` +
                    `**Similarity Score:** ${result.similarity_score}\n` +
                    `**URL:** ${result.url}\n\n` +
                    `**Content:** ${result.chunk_text}\n\n---\n`
                  ).join('\n')
          }
        ]
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`
        }
      ],
      isError: true
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Comedy MCP server running...');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});