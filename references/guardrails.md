# Guardrails: Input and Output Validation

## What are Guardrails?

Guardrails are validators that run alongside agent execution to check inputs and outputs. They provide safety, compliance, and quality controls.

**Input Guardrails**: Validate user input before or during agent execution
**Output Guardrails**: Validate agent responses before returning to user

## Input Guardrails

```typescript
import { InputGuardrail } from '@openai/agents';

const contentFilter: InputGuardrail = {
  name: 'Content Filter',
  runInParallel: true,  // Run concurrently with LLM call (default)
  execute: async ({ input, context }) => {
    // Validate the user's input
    const isSafe = await moderationCheck(input);

    return {
      outputInfo: { moderationResult: isSafe },  // Optional metadata
      tripwireTriggered: !isSafe,  // true = halt execution
    };
  },
};

const agent = new Agent({
  inputGuardrails: [contentFilter],
});
```

### Execution Modes

**Parallel (default)**: Guardrail runs concurrently with LLM call
```typescript
runInParallel: true  // Faster, but guardrail can't modify input
```

**Sequential**: Guardrail completes before LLM call
```typescript
runInParallel: false  // Can block based on results
```

### Tripwire Behavior

When `tripwireTriggered: true`:
- Agent execution halts immediately
- Error thrown with guardrail name
- No LLM call completed (if sequential)
- LLM call abandoned (if parallel and guardrail finishes first)

```typescript
const authGuardrail: InputGuardrail = {
  name: 'Authentication Check',
  runInParallel: false,  // Block until auth completes
  execute: async ({ context }) => {
    const isAuthenticated = await verifyUser(context.userId);
    return {
      outputInfo: { authenticated: isAuthenticated },
      tripwireTriggered: !isAuthenticated,  // Halt if not authenticated
    };
  },
};
```

### Input Guardrail Patterns

**Content Moderation**:
```typescript
const moderationGuardrail: InputGuardrail = {
  name: 'Content Moderation',
  runInParallel: true,
  execute: async ({ input }) => {
    const result = await openai.moderations.create({ input });
    const flagged = result.results[0].flagged;

    return {
      outputInfo: { categories: result.results[0].categories },
      tripwireTriggered: flagged,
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
    const limit = await checkRateLimit(context.userId);

    return {
      outputInfo: { requestsRemaining: limit.remaining },
      tripwireTriggered: limit.exceeded,
    };
  },
};
```

**Permission Check**:
```typescript
const permissionGuardrail: InputGuardrail = {
  name: 'Permission Check',
  runInParallel: false,
  execute: async ({ input, context }) => {
    const hasAccess = await checkPermission(
      context.userId,
      extractRequestedResource(input)
    );

    return {
      outputInfo: { resource: extractRequestedResource(input) },
      tripwireTriggered: !hasAccess,
    };
  },
};
```

**Input Validation**:
```typescript
const inputValidation: InputGuardrail = {
  name: 'Input Validation',
  runInParallel: false,
  execute: async ({ input }) => {
    const errors = [];

    if (input.length > 10000) {
      errors.push('Input too long (max 10,000 characters)');
    }

    if (containsSQLInjection(input)) {
      errors.push('Potential SQL injection detected');
    }

    return {
      outputInfo: { errors },
      tripwireTriggered: errors.length > 0,
    };
  },
};
```

## Output Guardrails

```typescript
import { OutputGuardrail } from '@openai/agents';

const responseValidator: OutputGuardrail = {
  name: 'Response Validator',
  execute: async ({ output, context }) => {
    // Validate the agent's output
    const isCompliant = await checkCompliance(output);

    return {
      outputInfo: { complianceCheck: isCompliant },
      tripwireTriggered: !isCompliant,  // true = throw error, don't return
    };
  },
};

const agent = new Agent({
  outputGuardrails: [responseValidator],
});
```

### Output Guardrail Patterns

**PII Detection**:
```typescript
const piiGuardrail: OutputGuardrail = {
  name: 'PII Detection',
  execute: async ({ output }) => {
    const detected = {
      emails: extractEmails(output),
      phones: extractPhones(output),
      ssn: extractSSN(output),
    };

    const hasPII = Object.values(detected).some(arr => arr.length > 0);

    return {
      outputInfo: { detectedPII: detected },
      tripwireTriggered: hasPII,
    };
  },
};
```

**Response Quality**:
```typescript
const qualityGuardrail: OutputGuardrail = {
  name: 'Quality Check',
  execute: async ({ output }) => {
    const issues = [];

    if (output.length < 10) {
      issues.push('Response too short');
    }

    if (output.includes('I don\'t know') && output.length < 50) {
      issues.push('Non-helpful response');
    }

    if (!output.includes('?') && output.includes('more information')) {
      issues.push('Should ask clarifying question');
    }

    return {
      outputInfo: { qualityIssues: issues },
      tripwireTriggered: issues.length > 0,
    };
  },
};
```

**Brand Safety**:
```typescript
const brandSafetyGuardrail: OutputGuardrail = {
  name: 'Brand Safety',
  execute: async ({ output }) => {
    const violations = [];

    if (output.match(/competitor name/i)) {
      violations.push('Mentioned competitor');
    }

    if (output.match(/guaranteed|promise|100%/i)) {
      violations.push('Unsupported claims');
    }

    return {
      outputInfo: { violations },
      tripwireTriggered: violations.length > 0,
    };
  },
};
```

**Regulatory Compliance**:
```typescript
const complianceGuardrail: OutputGuardrail = {
  name: 'HIPAA Compliance',
  execute: async ({ output, context }) => {
    // Check for protected health information
    const violations = checkHIPAACompliance(output);

    // Log for audit trail
    await logComplianceCheck(context.userId, output, violations);

    return {
      outputInfo: { complianceViolations: violations },
      tripwireTriggered: violations.length > 0,
    };
  },
};
```

## Agent-Based Guardrails

Use another agent as a guardrail:

```typescript
const filterAgent = new Agent({
  name: 'Content Filter',
  instructions: `Analyze the input and determine if it violates our content policy.
Return JSON: { "safe": boolean, "reason": string }`,
  outputType: z.object({
    safe: z.boolean(),
    reason: z.string(),
  }),
});

const contentGuardrail: InputGuardrail = {
  name: 'AI Content Filter',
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

**When to use agent-based guardrails**:
- Complex policy decisions
- Natural language analysis required
- Nuanced judgment calls
- Evolving rules (update instructions vs. code)

**Tradeoffs**:
- ✓ Flexible, interpretable rules
- ✓ Can explain reasoning
- ✗ Slower (additional LLM call)
- ✗ Non-deterministic
- ✗ Costs more

## Multiple Guardrails

Agents can have multiple guardrails that run independently:

```typescript
const agent = new Agent({
  inputGuardrails: [
    authGuardrail,      // Check authentication
    rateLimitGuardrail, // Check rate limits
    moderationGuardrail, // Check content
  ],
  outputGuardrails: [
    piiGuardrail,       // Check for PII
    qualityGuardrail,   // Check response quality
    brandGuardrail,     // Check brand compliance
  ],
});
```

**Execution**: All guardrails run. If any trigger, execution halts.

## Guardrail Context

Guardrails receive the same context as tools:

```typescript
interface UserContext {
  userId: string;
  tier: 'free' | 'premium';
  permissions: string[];
}

const tierGuardrail: InputGuardrail<UserContext> = {
  name: 'Tier Check',
  runInParallel: false,
  execute: async ({ input, context }) => {
    const requiresPremium = detectPremiumFeature(input);
    const isPremium = context.tier === 'premium';

    return {
      outputInfo: { feature: requiresPremium, userTier: context.tier },
      tripwireTriggered: requiresPremium && !isPremium,
    };
  },
};

await run(agent, input, {
  context: { userId: '123', tier: 'free', permissions: [] },
});
```

## Error Handling

When guardrails trigger:

```typescript
try {
  const result = await run(agent, input);
  console.log(result.finalOutput);
} catch (error) {
  if (error.message.includes('Guardrail')) {
    console.error('Guardrail blocked execution:', error.message);
    // Handle policy violation
  } else {
    throw error;
  }
}
```

Access guardrail outputInfo before failure (if needed):
```typescript
const infoGuardrail: InputGuardrail = {
  name: 'Info Collector',
  runInParallel: false,
  execute: async ({ input, context }) => {
    const analysis = await analyzeInput(input);

    // Store analysis even if we trigger
    context.analysis = analysis;

    return {
      outputInfo: analysis,
      tripwireTriggered: analysis.risk === 'high',
    };
  },
};
```

## Performance Considerations

**Parallel guardrails** reduce latency:
```typescript
// Good: runs during LLM call
runInParallel: true  // ~0ms added latency if LLM slower than guardrail

// Slower: waits for completion
runInParallel: false  // +guardrail_time_ms latency
```

**Lightweight checks** are better for parallel:
```typescript
// Good for parallel: fast, synchronous checks
runInParallel: true,
execute: async ({ input }) => {
  return {
    tripwireTriggered: input.length > 10000,  // instant check
  };
}

// Bad for parallel: slow checks waste time if LLM finishes first
runInParallel: true,
execute: async ({ input }) => {
  await complexDatabaseQuery();  // slow operation
  // ...
}
```

**Agent-based guardrails** are slow:
```typescript
// Adds ~1-3 seconds
execute: async ({ input }) => {
  const result = await run(filterAgent, input);  // Full LLM call
  return { tripwireTriggered: !result.finalOutput.safe };
}
```

Use only when logic requires LLM reasoning.

## Testing Guardrails

```typescript
// Test: guardrail triggers
try {
  await run(agent, 'inappropriate content');
  assert.fail('Should have triggered guardrail');
} catch (error) {
  assert(error.message.includes('Content Filter'));
}

// Test: guardrail passes
const result = await run(agent, 'appropriate content');
assert(result.finalOutput);

// Test: guardrail outputInfo
const customGuardrail: InputGuardrail = {
  name: 'Test',
  execute: async () => {
    return {
      outputInfo: { checked: true, timestamp: Date.now() },
      tripwireTriggered: false,
    };
  },
};
// outputInfo available in logs/traces
```

## Best Practices

**Layer defense**: Use multiple guardrails for critical systems
```typescript
inputGuardrails: [
  authGuardrail,     // Is user allowed?
  rateLimitGuardrail, // Within quota?
  moderationGuardrail, // Content appropriate?
]
```

**Fail safely**: Trigger on uncertainty
```typescript
return {
  tripwireTriggered: !isDefinitelySafe,  // Block if unsure
};
```

**Log everything**: Use outputInfo for audit trails
```typescript
return {
  outputInfo: {
    userId: context.userId,
    timestamp: Date.now(),
    result: analysisResult,
  },
  tripwireTriggered: shouldBlock,
};
```

**Test both paths**: Verify guardrails trigger AND don't false-positive
```typescript
// Should block
await expectGuardrailTrigger(agent, maliciousInput);

// Should allow
await expectGuardrailPass(agent, legitimateInput);
```
