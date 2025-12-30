# Add Guardrails

Add input or output validation to agents.

<required_reading>
- [references/guardrails.md](../references/guardrails.md) - Guardrail patterns and implementation
</required_reading>

## Input Guardrails

Validate user input before/during agent execution.

### 1. Define Guardrail

```typescript
import { InputGuardrail } from '@openai/agents';

const contentFilter: InputGuardrail = {
  name: 'Content Filter',
  runInParallel: true,  // Run alongside LLM call
  execute: async ({ input, context }) => {
    const isSafe = await moderationCheck(input);

    return {
      outputInfo: { safe: isSafe },  // Logged for observability
      tripwireTriggered: !isSafe,    // true = halt execution
    };
  },
};
```

### 2. Add to Agent

```typescript
const agent = new Agent({
  name: 'Assistant',
  instructions: 'Help the user',
  inputGuardrails: [contentFilter],
});
```

### 3. Test Guardrail

```typescript
// Should trigger
try {
  await run(agent, 'inappropriate content');
  fail('Should have triggered guardrail');
} catch (error) {
  expect(error.message).toContain('Content Filter');
}

// Should pass
const result = await run(agent, 'appropriate content');
expect(result.finalOutput).toBeDefined();
```

## Output Guardrails

Validate agent responses before returning.

### 1. Define Guardrail

```typescript
import { OutputGuardrail } from '@openai/agents';

const piiFilter: OutputGuardrail = {
  name: 'PII Detection',
  execute: async ({ output, context }) => {
    const hasPII = detectPII(output);

    return {
      outputInfo: { piiDetected: hasPII },
      tripwireTriggered: hasPII,  // Block if PII found
    };
  },
};
```

### 2. Add to Agent

```typescript
const agent = new Agent({
  name: 'Assistant',
  outputGuardrails: [piiFilter],
});
```

## Common Patterns

**Authentication**:
```typescript
const authGuardrail: InputGuardrail = {
  name: 'Auth Check',
  runInParallel: false,
  execute: async ({ context }) => {
    const isAuth = await verifyUser(context.userId);
    return {
      tripwireTriggered: !isAuth,
    };
  },
};
```

**Rate Limiting**:
```typescript
const rateLimitGuardrail: InputGuardrail = {
  name: 'Rate Limit',
  runInParallel: false,
  execute: async ({ context }) => {
    const exceeded = await checkRateLimit(context.userId);
    return {
      outputInfo: { userId: context.userId, exceeded },
      tripwireTriggered: exceeded,
    };
  },
};
```

**Content Moderation**:
```typescript
const moderationGuardrail: InputGuardrail = {
  name: 'Moderation',
  runInParallel: true,
  execute: async ({ input }) => {
    const result = await openai.moderations.create({ input });
    return {
      tripwireTriggered: result.results[0].flagged,
    };
  },
};
```

**Response Quality**:
```typescript
const qualityGuardrail: OutputGuardrail = {
  name: 'Quality Check',
  execute: async ({ output }) => {
    const tooShort = output.length < 10;
    const unhelpful = output.includes("I don't know");

    return {
      tripwireTriggered: tooShort || unhelpful,
    };
  },
};
```

## Agent-Based Guardrails

Use another agent for complex validation:

```typescript
const filterAgent = new Agent({
  name: 'Filter',
  instructions: 'Determine if input violates policy',
  outputType: z.object({
    safe: z.boolean(),
    reason: z.string(),
  }),
});

const guardrail: InputGuardrail = {
  name: 'AI Filter',
  runInParallel: true,
  execute: async ({ input }) => {
    const result = await run(filterAgent, input);
    return {
      outputInfo: result.finalOutput,
      tripwireTriggered: !result.finalOutput.safe,
    };
  },
};
```

## Multiple Guardrails

```typescript
const agent = new Agent({
  inputGuardrails: [
    authGuardrail,
    rateLimitGuardrail,
    moderationGuardrail,
  ],
  outputGuardrails: [
    piiFilter,
    qualityCheck,
  ],
});
```

All must pass for execution to complete.

## Performance Considerations

**Use runInParallel for fast checks**:
```typescript
runInParallel: true  // Good for <100ms checks
```

**Use sequential for slow/blocking checks**:
```typescript
runInParallel: false  // Auth, database lookups
```

## Verification

- ✓ Guardrail triggers on violations
- ✓ Guardrail passes on valid inputs
- ✓ outputInfo is logged correctly
- ✓ Performance is acceptable
