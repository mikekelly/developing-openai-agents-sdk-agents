# Anti-Patterns and Common Mistakes

## Agent Design Anti-Patterns

### ❌ Vague Instructions

```typescript
// Bad
instructions: 'You are a helpful assistant.'

// Good
instructions: `You are a customer support agent for Acme SaaS.
Your role: Answer product questions, troubleshoot issues, escalate to human when needed.
Your constraints: Cannot access billing, cannot promise features, cannot make refunds.
Your tone: Professional, empathetic, concise.`
```

**Why**: Vague instructions produce unpredictable behavior. LLMs need clear role, capabilities, and constraints.

### ❌ Instructions as Tools

```typescript
// Bad: static reference data as tool
const getTOS = tool({
  name: 'get_terms_of_service',
  execute: async () => 'Our TOS is...',
});

// Good: include in instructions
instructions: `Our Terms of Service: [summary]
For detailed questions, refer customer to: https://example.com/tos`
```

**Why**: Tool calls add latency and cost. Static information belongs in instructions.

### ❌ God Agent

```typescript
// Bad: one agent does everything
const godAgent = new Agent({
  instructions: `Handle support, billing, sales, technical issues, account management...`,
  tools: [50+ tools],
});

// Good: specialized agents
const triage = new Agent({
  handoffs: [supportAgent, billingAgent, salesAgent],
});
```

**Why**: Agents perform better with focused roles. Context windows fill up. Too many tools confuse decision-making.

### ❌ Too Many Handoff Options

```typescript
// Bad: decision paralysis
handoffs: [agent1, agent2, agent3, agent4, agent5, agent6, agent7, agent8]

// Good: hierarchical or grouped
handoffs: [technicalSupport, businessSupport]
// Then technicalSupport has: [bugs, features, integrations]
```

**Why**: LLMs struggle with >5-7 options. Group related options hierarchically.

## Tool Design Anti-Patterns

### ❌ Tools that Return Too Much Data

```typescript
// Bad: dumps entire database
execute: async () => {
  return await db.getAllUsers();  // Returns 10,000 records
}

// Good: paginated and filtered
execute: async ({ search, limit = 10, offset = 0 }) => {
  return await db.searchUsers(search, limit, offset);
}
```

**Why**: Large outputs consume tokens, confuse LLMs, hit context limits.

### ❌ Generic Tools

```typescript
// Bad: unclear purpose
const databaseTool = tool({
  name: 'query_database',
  description: 'Run a database query',
  parameters: z.object({ sql: z.string() }),
  execute: async ({ sql }) => db.run(sql),
});

// Good: specific, safe
const getOrderStatus = tool({
  name: 'get_order_status',
  description: 'Check the current status of an order by order ID',
  parameters: z.object({ orderId: z.string() }),
  execute: async ({ orderId }) => db.getOrderStatus(orderId),
});
```

**Why**: Generic tools are:
- Unclear when to use
- Security risks (SQL injection)
- Unpredictable outputs
- Hard to document

### ❌ Throwing Exceptions in Tools

```typescript
// Bad: LLM can't see errors
execute: async ({ id }) => {
  const item = await db.find(id);
  if (!item) throw new Error('Not found');
  return item;
}

// Good: return error string
execute: async ({ id }) => {
  const item = await db.find(id);
  if (!item) {
    return `Error: No item found with ID ${id}. Please verify the ID and try again.`;
  }
  return item;
}
```

**Why**: Exceptions break execution. Error strings let the LLM:
- Apologize to the user
- Request correct input
- Try alternative approaches

### ❌ Side Effects Without Approval

```typescript
// Bad: destructive action without approval
const deleteTool = tool({
  name: 'delete_account',
  execute: async ({ userId }) => {
    await db.deleteUser(userId);  // No confirmation!
    return 'Account deleted';
  },
});

// Good: require approval for destructive actions
const deleteTool = tool({
  name: 'delete_account',
  needsApproval: true,  // Human must approve
  execute: async ({ userId }) => {
    await db.deleteUser(userId);
    return 'Account deleted';
  },
});
```

**Why**: Agents can misinterpret intent. Always require approval for:
- Destructive operations (delete, overwrite)
- Financial transactions
- External communications (emails, messages)
- Sensitive data access

## Orchestration Anti-Patterns

### ❌ Unnecessary Manager

```typescript
// Bad: manager for single task
const manager = new Agent({
  tools: [simpleCalculator.asTool(...)],
});

// Good: direct execution
const result = await run(simpleCalculator, input);
```

**Why**: Orchestration adds overhead. Use it when coordination is actually needed.

### ❌ Circular Handoffs

```typescript
// Bad: agents can loop forever
const agentA = new Agent({
  handoffs: [agentB],
});

const agentB = new Agent({
  handoffs: [agentA],  // Can bounce back to A
});
```

**Why**: Creates potential infinite loops. Use:
- Clear terminal agents (no handoffs out)
- `maxTurns` limits
- Instructions to return control explicitly

### ❌ Deep Hierarchies

```typescript
// Bad: too many levels
CEO_agent → Manager_agent → TeamLead_agent → Worker_agent → Task_agent

// Good: flat
Coordinator → [Worker1, Worker2, Worker3]
```

**Why**: Each level adds latency, cost, and potential errors. Keep hierarchies ≤3 levels.

### ❌ Sequential When Parallel Works

```typescript
// Bad: slow
const a = await run(agent1, input);
const b = await run(agent2, input);
const c = await run(agent3, input);

// Good: fast
const [a, b, c] = await Promise.all([
  run(agent1, input),
  run(agent2, input),
  run(agent3, input),
]);
```

**Why**: Parallel execution can save significant time when tasks are independent.

## Guardrail Anti-Patterns

### ❌ Expensive Parallel Guardrails

```typescript
// Bad: slow guardrail defeats parallel benefit
const guardrail: InputGuardrail = {
  runInParallel: true,
  execute: async ({ input }) => {
    await slowDatabaseQuery();  // Takes 5 seconds
    await anotherSlowCheck();   // Takes 3 seconds
    return { tripwireTriggered: false };
  },
};
```

**Why**: If guardrail is slower than LLM, parallelism doesn't help. Use `runInParallel: false` for slow guardrails or optimize them.

### ❌ Guardrails for Business Logic

```typescript
// Bad: using guardrail to modify behavior
const guardrail: InputGuardrail = {
  execute: async ({ input, context }) => {
    // Trying to change agent behavior based on input
    context.shouldBeConcise = input.includes('quick');
    return { tripwireTriggered: false };
  },
};

// Good: use dynamic instructions
instructions: (ctx) => {
  return ctx.context.prefersConcise
    ? 'Be extremely concise.'
    : 'Provide detailed explanations.';
}
```

**Why**: Guardrails are for validation, not behavior modification. Use instructions/context for behavior.

### ❌ False Sense of Security

```typescript
// Bad: single guardrail for critical system
inputGuardrails: [simpleContentFilter]

// Good: layered defense
inputGuardrails: [
  authenticationCheck,
  rateLimitCheck,
  contentModerationCheck,
  policyComplianceCheck,
]
```

**Why**: No single guardrail is perfect. Layer multiple guardrails for critical systems.

## Context and State Anti-Patterns

### ❌ Global State

```typescript
// Bad: global mutable state
let currentUser = null;

const tool = tool({
  execute: async () => {
    return `User: ${currentUser}`;  // Fragile, not thread-safe
  },
});

// Good: context injection
interface Context {
  user: User;
}

const tool = tool({
  execute: async (args, ctx: RunContext<Context>) => {
    return `User: ${ctx.context.user.name}`;
  },
});
```

**Why**: Global state is fragile, not thread-safe, and makes testing hard. Use RunContext.

### ❌ Overloading Context

```typescript
// Bad: context becomes junk drawer
context: {
  db, cache, logger, metrics, config, apis, user, session,
  temporaryVar1, temporaryVar2, lastResult, debugFlag, ...
}

// Good: focused context
context: {
  userId: '123',
  db: database,
  permissions: ['read', 'write'],
}
```

**Why**: Keep context focused on what tools need. Don't use it as a catch-all for state.

## Testing Anti-Patterns

### ❌ Not Testing with Real LLMs

```typescript
// Bad: mocking LLM
jest.mock('@openai/agents', () => ({
  run: jest.fn().mockResolvedValue({ finalOutput: 'mocked response' }),
}));

// Good: test with real LLM (use cheap model)
const result = await run(agent, testInput);
expect(result.finalOutput).toContain(expectedContent);
```

**Why**: Mocking hides emergent behavior, prompt issues, and real failure modes. Use gpt-4.1-mini for fast, cheap testing.

### ❌ Testing Implementation, Not Behavior

```typescript
// Bad: testing internal details
expect(agent.tools.length).toBe(3);
expect(agent.instructions).toContain('specific phrase');

// Good: testing outcomes
const result = await run(agent, 'check order status');
expect(result.finalOutput).toMatch(/order.*status/i);
expect(result.lastAgent).toBe(supportAgent);
```

**Why**: Implementation can change. Test what users experience: outputs and behavior.

## Performance Anti-Patterns

### ❌ Not Using Streaming for Long Responses

```typescript
// Bad: user waits 30 seconds for complete response
const result = await run(agent, input);
displayToUser(result.finalOutput);

// Good: stream for responsiveness
const stream = await run(agent, input, { stream: true });
for await (const chunk of stream) {
  if (chunk.type === 'text') {
    displayChunkToUser(chunk.data);
  }
}
```

**Why**: Streaming provides immediate feedback and better UX.

### ❌ Calling Expensive Tools Unnecessarily

```typescript
// Bad: tool always calls expensive API
const weatherTool = tool({
  execute: async ({ city }) => {
    return await expensiveWeatherAPI(city);  // $0.10 per call
  },
});

// Good: cache recent results
const cache = new Map();
const weatherTool = tool({
  execute: async ({ city }) => {
    const cached = cache.get(city);
    if (cached && Date.now() - cached.timestamp < 600000) {
      return cached.data;
    }
    const data = await expensiveWeatherAPI(city);
    cache.set(city, { data, timestamp: Date.now() });
    return data;
  },
});
```

**Why**: LLMs might call tools multiple times. Cache when appropriate.

## Security Anti-Patterns

### ❌ Trusting LLM Output Directly

```typescript
// Bad: executing LLM-generated code
const code = result.finalOutput;
eval(code);  // DANGEROUS

// Good: sandbox or validate
const code = result.finalOutput;
const validated = validateSafety(code);
if (validated.safe) {
  executeSandboxed(code);
}
```

**Why**: LLMs can be prompt-injected or make mistakes. Always validate before execution.

### ❌ Exposing Sensitive Data in Instructions

```typescript
// Bad: secrets in instructions
instructions: `API Key: sk-abc123
Database password: hunter2
...`

// Good: use context for runtime secrets
instructions: 'Use the provided API client to make requests'
context: { apiClient: authenticatedClient }
```

**Why**: Instructions may be logged, traced, or cached. Never include secrets.

### ❌ No Input Sanitization

```typescript
// Bad: trusting user input
execute: async ({ query }) => {
  return db.query(`SELECT * FROM users WHERE name = '${query}'`);
}

// Good: parameterized queries
execute: async ({ query }) => {
  return db.query('SELECT * FROM users WHERE name = ?', [query]);
}
```

**Why**: LLMs don't prevent injection attacks. Always sanitize inputs to external systems.
