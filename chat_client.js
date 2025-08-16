import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import readline from 'readline';
import chalk from 'chalk';

class ComedyChatClient {
  constructor() {
    this.client = null;
    this.transport = null;
    this.connected = false;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: chalk.cyan('comedy> ')
    });
  }

  async connect() {
    try {
      this.transport = new StdioClientTransport({
        command: 'node',
        args: ['src/server.js'],
      });

      this.client = new Client(
        {
          name: 'comedy-chat-client',
          version: '1.0.0',
        },
        {
          capabilities: {},
        }
      );

      await this.client.connect(this.transport);
      this.connected = true;
      console.log(chalk.green('✓ Connected to Comedy MCP Server'));
      
      // List available tools
      const toolsResponse = await this.client.request({
        method: 'tools/list',
      });
      
      console.log(chalk.yellow('\nAvailable commands:'));
      toolsResponse.tools.forEach(tool => {
        console.log(chalk.gray(`  /${tool.name}`) + ' - ' + tool.description);
      });
      console.log(chalk.gray('  /help') + ' - Show this help message');
      console.log(chalk.gray('  /exit') + ' - Quit the chat client\n');
      
    } catch (error) {
      console.error(chalk.red('Failed to connect to MCP server:'), error.message);
      throw error;
    }
  }

  async callTool(toolName, args) {
    try {
      const response = await this.client.request({
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args
        }
      });
      return response.content[0].text;
    } catch (error) {
      return chalk.red(`Error calling tool ${toolName}: ${error.message}`);
    }
  }

  async processCommand(input) {
    const trimmed = input.trim();
    
    // Check for commands
    if (trimmed.startsWith('/')) {
      const parts = trimmed.split(' ');
      const command = parts[0].substring(1);
      const args = parts.slice(1).join(' ');
      
      switch(command) {
        case 'help':
          await this.showHelp();
          break;
          
        case 'exit':
        case 'quit':
          return false;
          
        case 'search':
        case 'search_comedy':
          if (!args) {
            console.log(chalk.yellow('Usage: /search <query>'));
            console.log(chalk.gray('Example: /search airplane food'));
          } else {
            console.log(chalk.gray('Searching...'));
            const result = await this.callTool('search_comedy', { query: args, limit: 5 });
            this.displayResults(result);
          }
          break;
          
        case 'transcript':
        case 'search_by_transcript':
          if (!args) {
            console.log(chalk.yellow('Usage: /transcript <your comedy text>'));
            console.log(chalk.gray('Example: /transcript So I was at the grocery store...'));
          } else {
            console.log(chalk.gray('Finding similar content...'));
            const result = await this.callTool('search_by_transcript', { transcript: args, limit: 5 });
            this.displayResults(result);
          }
          break;
          
        case 'comedians':
        case 'list_comedians':
          console.log(chalk.gray('Fetching comedians...'));
          const comedians = await this.callTool('list_comedians', {});
          this.displayResults(comedians);
          break;
          
        case 'scripts':
        case 'get_comedian_scripts':
          if (!args) {
            console.log(chalk.yellow('Usage: /scripts <comedian name>'));
            console.log(chalk.gray('Example: /scripts Nate Bargatze'));
          } else {
            console.log(chalk.gray(`Getting scripts for ${args}...`));
            const scripts = await this.callTool('get_comedian_scripts', { comedian: args });
            this.displayResults(scripts);
          }
          break;
          
        case 'compare':
        case 'compare_comedians':
          if (!args) {
            console.log(chalk.yellow('Usage: /compare <comedian1>, <comedian2>, ...'));
            console.log(chalk.gray('Example: /compare Bill Burr, Dave Chappelle'));
          } else {
            const comedianList = args.split(',').map(c => c.trim());
            console.log(chalk.gray(`Comparing ${comedianList.join(', ')}...`));
            const comparison = await this.callTool('compare_comedians', { comedians: comedianList });
            this.displayResults(comparison);
          }
          break;
          
        case 'unique':
        case 'analyze_uniqueness':
          if (!args) {
            console.log(chalk.yellow('Usage: /unique <comedian name>'));
            console.log(chalk.gray('Example: /unique George Carlin'));
          } else {
            console.log(chalk.gray(`Analyzing uniqueness of ${args}...`));
            const analysis = await this.callTool('analyze_uniqueness', { comedian: args });
            this.displayResults(analysis);
          }
          break;
          
        default:
          console.log(chalk.red(`Unknown command: /${command}`));
          console.log(chalk.gray('Type /help for available commands'));
      }
    } else {
      // Natural language processing
      await this.processNaturalLanguage(trimmed);
    }
    
    return true;
  }

  async processNaturalLanguage(input) {
    const lower = input.toLowerCase();
    
    // Detect intent based on keywords
    if (lower.includes('find') || lower.includes('search') || lower.includes('similar')) {
      console.log(chalk.gray('Searching for similar content...'));
      const result = await this.callTool('search_by_transcript', { transcript: input, limit: 5 });
      this.displayResults(result);
    } else if (lower.includes('list') && lower.includes('comedian')) {
      console.log(chalk.gray('Fetching comedians...'));
      const comedians = await this.callTool('list_comedians', {});
      this.displayResults(comedians);
    } else if (lower.includes('compare')) {
      console.log(chalk.yellow('To compare comedians, use: /compare <comedian1>, <comedian2>'));
    } else if (lower.includes('unique') || lower.includes('analysis')) {
      console.log(chalk.yellow('To analyze a comedian\'s uniqueness, use: /unique <comedian name>'));
    } else {
      // Default to transcript search
      console.log(chalk.gray('Searching for similar comedy content...'));
      const result = await this.callTool('search_by_transcript', { transcript: input, limit: 5 });
      this.displayResults(result);
    }
  }

  displayResults(result) {
    // Try to parse as JSON first for structured display
    try {
      const parsed = JSON.parse(result);
      console.log(chalk.green('\nResults:'));
      console.log(JSON.stringify(parsed, null, 2));
    } catch {
      // If not JSON, display as formatted text
      console.log(chalk.green('\nResults:'));
      console.log(result);
    }
    console.log();
  }

  async showHelp() {
    console.log(chalk.yellow('\n📚 Comedy MCP Chat Client Help\n'));
    console.log(chalk.white('Commands:'));
    console.log(chalk.gray('  /search <query>') + ' - Search comedy scripts using keywords');
    console.log(chalk.gray('  /transcript <text>') + ' - Find similar content to your transcript');
    console.log(chalk.gray('  /comedians') + ' - List all comedians in the database');
    console.log(chalk.gray('  /scripts <comedian>') + ' - Get all scripts for a comedian');
    console.log(chalk.gray('  /compare <c1>, <c2>') + ' - Compare multiple comedians');
    console.log(chalk.gray('  /unique <comedian>') + ' - Analyze comedian\'s uniqueness');
    console.log(chalk.gray('  /help') + ' - Show this help message');
    console.log(chalk.gray('  /exit') + ' - Quit the chat client');
    
    console.log(chalk.white('\nNatural Language:'));
    console.log(chalk.gray('  Just type or paste comedy content to find similar material'));
    console.log(chalk.gray('  Example: "So I was at the airport yesterday..."'));
    console.log();
  }

  async start() {
    console.log(chalk.magenta('🎭 Comedy MCP Chat Client'));
    console.log(chalk.gray('Connecting to server...\n'));
    
    await this.connect();
    
    this.rl.prompt();
    
    this.rl.on('line', async (line) => {
      const shouldContinue = await this.processCommand(line);
      
      if (!shouldContinue) {
        await this.disconnect();
        return;
      }
      
      this.rl.prompt();
    });
    
    this.rl.on('close', async () => {
      await this.disconnect();
    });
  }

  async disconnect() {
    console.log(chalk.yellow('\nDisconnecting...'));
    if (this.client && this.connected) {
      await this.client.close();
    }
    this.rl.close();
    console.log(chalk.green('Goodbye! 👋'));
    process.exit(0);
  }
}

// Chalk is already installed via npm

// Start the chat client
const client = new ComedyChatClient();
client.start().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});