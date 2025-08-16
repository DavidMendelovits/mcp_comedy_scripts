# Comedy Scripts MCP Server

An MCP (Model Context Protocol) server that scrapes comedy scripts, stores them with vector embeddings, and provides semantic search and analysis tools for comedy research.

## Features

- **Web Scraping**: Automatically scrapes comedy scripts from scrapsfromtheloft.com
- **Vector Search**: Semantic similarity search using vector embeddings
- **Comedy Analysis**: Compare comedians, analyze uniqueness, extract themes
- **SQLite Storage**: Efficient local storage with sqlite-vec for vector operations
- **MCP Integration**: Works seamlessly with Claude Desktop

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Install Playwright Browser

```bash
npx playwright install chromium
```

### 3. Configure API Key (Optional)

For production use with real embeddings, add your Anthropic API key to `.env`:

```
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

**Note**: By default, the system uses a simple hash-based embedding that doesn't require API calls. This is suitable for development and testing.

### 4. Initialize Database

```bash
npm run init-db
```

### 5. Scrape Comedy Scripts

```bash
npm run scrape
```

This will scrape comedy scripts and populate the database. The scraping process may take some time.

## Configure Claude Desktop

Add this configuration to your Claude Desktop config file:

**Mac**: `~/.claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "comedy-research": {
      "command": "node",
      "args": ["./src/server.js"],
      "cwd": "/Users/davidmendelovits/space/mcp_comedy_scripts"
    }
  }
}
```

Replace `/path/to/mcp_comedy_scripts` with the actual path to this project.

## Available MCP Tools

Once configured, you can use these tools in Claude:

### 1. `search_comedy`
Search for comedy content using semantic similarity.
- **Example**: "Search for comedy about relationships"

### 2. `compare_comedians`
Compare writing styles and vocabulary between multiple comedians.
- **Example**: "Compare George Carlin and Dave Chappelle"

### 3. `analyze_uniqueness`
Analyze how unique a comedian's material is compared to others.
- **Example**: "How unique is Jerry Seinfeld's material?"

### 4. `list_comedians`
List all comedians in the database with their script counts.

### 5. `get_comedian_scripts`
Get all scripts for a specific comedian.
- **Example**: "Show me scripts from Louis CK"

## Development Notes

### Embeddings

The system supports two embedding modes:

1. **Simple Embeddings** (Default): Uses a hash-based approach that doesn't require API calls. Good for development and testing.

2. **Anthropic Embeddings**: For production use, you can switch to using Claude for generating embeddings by:
   - Adding your API key to `.env`
   - Modifying `scraper.js` and `analysis.js` to use `generateEmbedding` instead of `generateSimpleEmbedding`

### Database Schema

- `comedy_scripts`: Stores full script texts with metadata
- `script_chunks`: Breaks scripts into searchable chunks
- `chunk_embeddings`: Vector embeddings for semantic search
- `script_analytics`: Pre-computed analytics for each script

## Troubleshooting

### Database Issues
If you encounter database errors, delete the database and reinitialize:
```bash
rm data/comedy.db
npm run init-db
```

### Scraping Issues
- The scraper includes rate limiting (2 second delay between pages)
- If scraping fails, you can re-run `npm run scrape` - it will skip already scraped content

### MCP Connection Issues
- Ensure the path in Claude Desktop config is absolute and correct
- Restart Claude Desktop after configuration changes
- Check that all dependencies are installed

## Future Enhancements

- Real-time embedding generation using Anthropic's API
- Joke structure analysis (setup/punchline detection)
- Topic evolution tracking over time
- Influence mapping between comedians
- Performance metrics tracking