# Debug Agent Behavior

Fix unexpected agent behavior, loops, or errors.

<required_reading>
- [references/tracing.md](../references/tracing.md) - Enable observability
- [references/anti-patterns.md](../references/anti-patterns.md) - Common issues
</required_reading>

## Enable Debug Logging

```bash
export DEBUG=openai-agents*
```

## Enable Tracing

```typescript
import { setTracingDisabled } from '@openai/agents';
setTracingDisabled(false);  // Enabled by default
```

View traces at OpenAI dashboard to see:
- Which tools were called
- Tool call parameters and results
- Handoffs between agents
- LLM reasoning

## Common Issues

### Agent Loops (Calls Same Tool Repeatedly)

**Symptoms**: Same tool called 3+ times with same/similar parameters

**Causes**:
- Tool returns incomplete data
- Tool returns error LLM doesn't understand
- Tool output doesn't satisfy agent's goal

**Fixes**:
1. **Return complete information**:
```typescript
// Bad: partial data
execute: async ({ id }) => {
  return `Status: ${status}`;  // Missing other details
}

// Good: complete data
execute: async ({ id }) => {
  return {
    status,
    details,
    nextSteps,
    relatedInfo,
  };
}
```

2. **Clarify in tool description**:
```typescript
description: 'Get order status. Returns complete order details including status, items, shipping, and timeline. No need to call multiple times.'
```

3. **Add stop condition to instructions**:
```typescript
instructions: 'After checking order status once, proceed with helping the customer. Do not repeatedly check the same order.'
```

### Agent Calls Wrong Tool

**Symptoms**: Uses tool A when tool B is more appropriate

**Fixes**:
1. **Improve tool descriptions**: Make them more distinct
2. **Add examples to description**:
```typescript
description: `Search products by name or features.
Example: Use for "show me laptops" or "products with 16GB RAM".
Do NOT use for specific SKUs - use get_product_details instead.`
```

3. **Simplify tool set**: Remove overlapping tools

### Agent Ignores Tools

**Symptoms**: Responds without calling any tools

**Fixes**:
1. **Make tool descriptions clearer**:
```typescript
// Weak
description: 'Gets order data'

// Strong
description: 'Retrieve order details. USE THIS when customer asks about an order. Required for order questions.'
```

2. **Update instructions**:
```typescript
instructions: 'You have access to tools. Always use get_order when customer asks about an order. Never guess order details.'
```

3. **Force tool use**:
```typescript
modelSettings: {
  toolChoice: 'required',  // Must call at least one tool
}
```

### Agent Errors/Crashes

**Symptoms**: Execution fails with exceptions

**Debug steps**:
1. Check error message
2. Check which tool failed (if any)
3. Review tool execution logs
4. Test tool independently

**Fix**:
```typescript
// Bad: throws exception
execute: async ({ id }) => {
  const item = await db.find(id);  // Throws if not found
  return item;
}

// Good: returns error string
execute: async ({ id }) => {
  try {
    const item = await db.find(id);
    if (!item) {
      return `Error: Item ${id} not found`;
    }
    return item;
  } catch (error) {
    return `Error: ${error.message}`;
  }
}
```

### Agent Gives Incorrect Information

**Symptoms**: Agent provides wrong/outdated data

**Fixes**:
1. **Update instructions** with correct information
2. **Remove conflicting tools**
3. **Test with temperature: 0** for deterministic behavior
4. **Add tools for dynamic data** instead of static instructions

### Agent Is Too Verbose/Concise

**Fix instructions**:
```typescript
// Too verbose
instructions: 'Be extremely concise. Use max 2 sentences.'

// Too concise
instructions: 'Provide detailed explanations with examples and context.'
```

**Adjust verbosity (GPT-5)**:
```typescript
modelSettings: {
  text: { verbosity: 'low' },  // or 'medium', 'high'
}
```

### Handoff Doesn't Occur

**Symptoms**: Triage agent doesn't hand off to specialist

**Fixes**:
1. **Make handoff instructions explicit**:
```typescript
instructions: 'You MUST hand off to Billing Specialist for ANY billing question. Hand off immediately - do not attempt to answer.'
```

2. **Simplify routing logic**: Fewer handoff options
3. **Check specialist names**: Must match exactly

## Debugging Workflow

1. **Enable tracing and logging**
2. **Reproduce the issue** with specific input
3. **Review traces** to understand what happened
4. **Identify root cause**:
   - Wrong tool called?
   - Tool returned bad data?
   - Instructions unclear?
   - Agent looping?
5. **Apply fix**
6. **Test with original input**
7. **Test with similar inputs** to ensure fix is general

## Test Cases for Debugging

```typescript
describe('Agent Debugging', () => {
  it('should not loop on same tool', async () => {
    const callCounts = new Map();

    const spyTool = jest.spyOn(myTool, 'execute').mockImplementation((args) => {
      const key = JSON.stringify(args);
      callCounts.set(key, (callCounts.get(key) || 0) + 1);
      return Promise.resolve('result');
    });

    await run(agent, input);

    // No tool should be called >2 times with same args
    for (const count of callCounts.values()) {
      expect(count).toBeLessThanOrEqual(2);
    }
  });
});
```

## Verification

- ✓ Issue is reproducible
- ✓ Root cause identified via traces
- ✓ Fix applied
- ✓ Original input now works correctly
- ✓ Similar inputs tested
- ✓ No new issues introduced
