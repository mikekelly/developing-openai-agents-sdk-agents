# Testing Strategies for Agentic Systems

## Core Principle

**Test with real LLMs**. Mocks hide emergent behavior, prompt issues, and actual failure modes.

## Unit Testing Agents

```typescript
import { Agent, run } from '@openai/agents';

describe('Support Agent', () => {
  it('should handle order status queries', async () => {
    const result = await run(supportAgent, 'What is the status of order 12345?');

    expect(result.finalOutput).toMatch(/order.*12345/i);
    expect(result.finalOutput).toMatch(/status/i);
  });

  it('should use the correct tool', async () => {
    // Mock the tool execution, not the LLM
    const toolSpy = jest.spyOn(orderStatusTool, 'execute');

    await run(supportAgent, 'Check order 12345');

    expect(toolSpy).toHaveBeenCalledWith(
      expect.objectContaining({ orderId: '12345' }),
      expect.anything()
    );
  });
});
```

## Testing Routing/Handoffs

```typescript
describe('Triage Agent', () => {
  it('should route billing questions to billing agent', async () => {
    const result = await run(triageAgent, 'I need a refund');
    expect(result.lastAgent.name).toBe('Billing Specialist');
  });

  it('should route technical questions to support', async () => {
    const result = await run(triageAgent, 'The API is broken');
    expect(result.lastAgent.name).toBe('Tech Support');
  });
});
```

## Testing Tools

```typescript
describe('Order Status Tool', () => {
  it('should return order details for valid ID', async () => {
    const result = await orderStatusTool.execute({
      orderId: 'ORD-123',
    }, mockContext);

    expect(result).toContain('ORD-123');
    expect(result).toContain('status');
  });

  it('should return error for invalid ID', async () => {
    const result = await orderStatusTool.execute({
      orderId: 'INVALID',
    }, mockContext);

    expect(result).toMatch(/error/i);
    expect(result).toMatch(/not found/i);
  });
});
```

## Testing Guardrails

```typescript
describe('Content Filter Guardrail', () => {
  it('should trigger on inappropriate content', async () => {
    const result = await contentFilter.execute({
      input: 'inappropriate content here',
      context: {},
    });

    expect(result.tripwireTriggered).toBe(true);
  });

  it('should pass safe content', async () => {
    const result = await contentFilter.execute({
      input: 'Hello, how can I help?',
      context: {},
    });

    expect(result.tripwireTriggered).toBe(false);
  });
});
```

## Integration Testing

```typescript
describe('Full Workflow', () => {
  it('should complete end-to-end refund flow', async () => {
    const context = {
      userId: 'test-user',
      db: testDatabase,
    };

    const result = await run(
      triageAgent,
      'I want to refund order ORD-123',
      { context }
    );

    expect(result.lastAgent.name).toBe('Billing Specialist');
    expect(result.finalOutput).toMatch(/refund.*processed/i);

    // Verify side effects
    const order = await testDatabase.getOrder('ORD-123');
    expect(order.status).toBe('refunded');
  });
});
```

## Snapshot Testing

```typescript
it('should generate consistent analysis', async () => {
  const result = await run(
    analyzerAgent,
    'Test input for analysis',
    { context: { temperature: 0 } }  // Use temperature: 0 for consistency
  );

  expect(result.finalOutput).toMatchSnapshot();
});
```

## Performance Testing

```typescript
it('should complete within acceptable time', async () => {
  const start = Date.now();

  await run(agent, input);

  const duration = Date.now() - start;
  expect(duration).toBeLessThan(5000);  // 5 second max
});
```

## Cost Monitoring

```typescript
let totalTokens = 0;

afterEach(() => {
  console.log(`Total tokens used: ${totalTokens}`);
});

it('should not exceed token budget', async () => {
  const result = await run(agent, input);

  // Extract token usage from result/traces
  const tokensUsed = getTokenCount(result);
  totalTokens += tokensUsed;

  expect(tokensUsed).toBeLessThan(10000);
});
```

## Best Practices

**Use cheap models for tests**: gpt-4.1-mini for fast iteration
**Set temperature: 0**: For more deterministic behavior
**Test edge cases**: Invalid inputs, missing data, errors
**Test failure modes**: What happens when tools fail?
**Mock external services**: APIs, databases (but not the LLM)
**Test with real data**: Representative user queries
**Parallel test execution**: Most tests can run concurrently

## What to Test

**✓ Test**:
- Agent outputs for given inputs
- Correct tool selection
- Routing to correct specialists
- Error handling
- Guardrail triggers
- Side effects (database updates, API calls)

**✗ Don't test**:
- Exact wording of responses (too brittle)
- Internal LLM reasoning
- Token counts (varies by model)
- Specific prompt phrasing (test behavior, not implementation)

## Test Organization

```
tests/
  agents/
    support-agent.test.ts
    billing-agent.test.ts
  tools/
    order-tools.test.ts
  guardrails/
    content-filter.test.ts
  workflows/
    refund-flow.test.ts
  integration/
    end-to-end.test.ts
```
