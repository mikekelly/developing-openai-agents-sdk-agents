# Optimize Agent Performance

Improve agent speed, cost, and quality.

<required_reading>
- [references/model-configuration.md](../references/model-configuration.md) - Model settings
- [references/tracing.md](../references/tracing.md) - Identify bottlenecks
</required_reading>

## Enable Tracing First

```typescript
import { setTracingDisabled } from '@openai/agents';
setTracingDisabled(false);
```

Run representative workflows and identify bottlenecks.

## Optimization Areas

### 1. Reduce Latency

**Enable streaming**:
```typescript
const result = await run(agent, input, { stream: true });
for await (const chunk of result) {
  displayToUser(chunk);
}
```

**Parallel tool execution**:
```typescript
modelSettings: {
  parallelToolCalls: true,  // If tools are independent
}
```

**Parallel guardrails**:
```typescript
inputGuardrails: [{
  runInParallel: true,  // For fast checks
  // ...
}]
```

**Code-driven parallel**:
```typescript
// Instead of sequential
const [a, b, c] = await Promise.all([
  run(agent1, input),
  run(agent2, input),
  run(agent3, input),
]);
```

### 2. Reduce Cost

**Use smaller model**:
```typescript
// For simple tasks
model: 'gpt-4.1-mini'  // Cheaper than gpt-4.1
```

**Reduce token usage**:
```typescript
// Limit response length
modelSettings: {
  maxTokens: 500,  // Instead of unlimited
}

// Concise instructions
instructions: 'Be extremely concise. Max 2 sentences per response.'

// Remove verbose tools
// Filter conversation history before handoffs
```

**Cache frequently used prompts** (if using Responses API)

### 3. Improve Quality

**Increase temperature for creativity**:
```typescript
modelSettings: {
  temperature: 0.9,  // For creative tasks
}
```

**Decrease temperature for accuracy**:
```typescript
modelSettings: {
  temperature: 0.1,  // For factual/classification tasks
}
```

**Use better model for complex tasks**:
```typescript
model: 'gpt-5.2'  // When quality matters more than cost
```

**Add reasoning effort (GPT-5)**:
```typescript
modelSettings: {
  reasoning: { effort: 'high' },
}
```

**Improve instructions**:
- More specific role/constraints
- Include examples
- Clarify decision criteria

**Improve tool descriptions**:
- Clarify when to use each tool
- Add examples
- Distinguish from similar tools

### 4. Reduce Tool Calls

**Include static data in instructions**:
```typescript
// Instead of tool for static data
instructions: `Our refund policy: 30 days, unused items only.`
```

**Return complete information**:
```typescript
// Bad: agent calls multiple times
execute: async ({ id }) => `Status: ${status}`;

// Good: complete info in one call
execute: async ({ id }) => ({
  status,
  details,
  timeline,
  options,
});
```

**Better tool descriptions**:
```typescript
description: 'Returns COMPLETE order info. No need to call again.'
```

### 5. Optimize Orchestration

**Flatten hierarchies**:
```typescript
// Instead of: Coordinator → Manager → Worker
// Use: Coordinator → [Worker1, Worker2, Worker3]
```

**Use code-driven for fixed workflows**:
```typescript
// Instead of manager agent deciding each step
const result = await run(agent1, input);
const final = await run(agent2, result.finalOutput);
```

## Benchmarking

```typescript
const start = Date.now();
const result = await run(agent, testInput);
const duration = Date.now() - start;

console.log(`Duration: ${duration}ms`);
console.log(`Tokens: ${getTokenCount(result)}`);
```

## Performance Targets

**Latency** (perceived by user):
- Interactive: <2s to first token (streaming)
- Background: <30s total

**Cost** (tokens):
- Simple query: <2,000 tokens
- Complex workflow: <10,000 tokens

**Quality**:
- Measure task completion rate
- Track user satisfaction
- Monitor error rates

## Monitoring

```typescript
// Track metrics
const metrics = {
  duration,
  tokens: getTokenCount(result),
  toolCalls: countToolCalls(result),
  success: result.finalOutput !== undefined,
};

await logMetrics(metrics);
```

## Verification

Before optimization:
- Benchmark current performance
- Identify bottleneck (tracing)

After optimization:
- Re-benchmark
- Verify improvement
- Check quality not degraded
- Test edge cases still work
