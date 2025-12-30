# Integrate MCP Servers

Add Model Context Protocol servers to provide additional tools.

<required_reading>
- Check existing OpenAI Agents SDK documentation for MCP integration
</required_reading>

## Hosted MCP (OpenAI Responses API)

```typescript
import { hostedMcpTool } from '@openai/agents';

const mcpTool = hostedMcpTool({
  serverLabel: 'my-server',
  serverUrl: 'https://example.com/mcp',
  allowedTools: ['tool1', 'tool2'],  // Optional: limit tools
});

const agent = new Agent({
  tools: [mcpTool],
});
```

## Streamable HTTP MCP Server

```typescript
import { MCPServerStreamableHttp } from '@openai/agents';

const server = new MCPServerStreamableHttp({
  url: 'https://example.com/mcp',
  name: 'My MCP Server',
});

await server.connect();
const tools = await server.listTools();

const agent = new Agent({
  tools: tools,
});
```

## Stdio MCP Server

For local command-based MCP servers:

```typescript
import { MCPServerStdio } from '@openai/agents';

const server = new MCPServerStdio({
  fullCommand: 'npx @modelcontextprotocol/server-filesystem /path/to/dir',
  name: 'Filesystem Server',
});

await server.connect();
const tools = await server.listTools();

const agent = new Agent({
  tools: tools,
});
```

## Complete Example

```typescript
import { Agent, run, hostedMcpTool } from '@openai/agents';

// Add MCP tools
const githubTools = hostedMcpTool({
  serverLabel: 'github',
  serverUrl: 'https://github-mcp.example.com',
  allowedTools: ['create_issue', 'list_repos'],
});

// Agent with MCP tools
const agent = new Agent({
  name: 'GitHub Assistant',
  instructions: 'Help manage GitHub repositories',
  tools: [githubTools],
});

// Use
const result = await run(agent, 'Create an issue in my repo');
```

## Verification

- ✓ MCP server connection succeeds
- ✓ Tools are available to agent
- ✓ Agent can call MCP tools
- ✓ Tool results return correctly
