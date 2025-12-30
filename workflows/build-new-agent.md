# Build New Agent

Build a new OpenAI Agents SDK agent from scratch.

<required_reading>
- [references/agents.md](../references/agents.md) - Agent configuration
- [references/architecture.md](../references/architecture.md) - Design philosophy
- [references/tools.md](../references/tools.md) - If adding tools
</required_reading>

## Steps

### 1. Define Agent Purpose

**Determine**:
- What role does this agent serve?
- What domain/expertise does it cover?
- What tasks should it handle?
- What tasks should it NOT handle?

**Write a clear purpose statement**:
```
"This agent handles customer billing questions including invoices, refunds, and subscription changes. It cannot handle technical support or account security issues."
```

### 2. Design Instructions

Create specific, actionable instructions:

```typescript
const instructions = `You are a [ROLE] for [COMPANY/PRODUCT].

Your capabilities:
- [Capability 1]
- [Capability 2]
- [Capability 3]

Your constraints:
- You cannot [constraint 1]
- You cannot [constraint 2]

When [situation], you should [action].

Your tone: [professional/friendly/concise/etc.]

Output format: [how responses should be structured]
`;
```

**Example**:
```typescript
const instructions = `You are a billing specialist for Acme SaaS.

Your capabilities:
- Look up invoice details
- Process refunds up to $1,000
- Update payment methods
- Explain billing cycles and charges

Your constraints:
- You cannot access account security settings
- You cannot issue refunds over $1,000 without approval
- You cannot discuss technical features

When a refund exceeds $1,000, ask the user for approval before processing.
When you don't have information, say so clearly and offer to escalate.

Your tone: professional, empathetic, concise

Output format: Brief explanation followed by action taken or next steps.
`;
```

### 3. Select Model

Choose based on task complexity:

```typescript
// Simple tasks (classification, extraction)
model: 'gpt-4.1-mini',

// General tasks (most use cases)
model: 'gpt-4.1',  // Default

// Complex reasoning, code generation
model: 'gpt-5.2',
```

### 4. Configure Model Settings (Optional)

```typescript
modelSettings: {
  temperature: 0.7,  // 0 = deterministic, 2 = creative
  maxTokens: 1000,   // Limit response length
  // ... other settings as needed
}
```

**Temperature guide**:
- 0.0-0.3: Factual, deterministic tasks
- 0.4-0.7: Balanced (default for most agents)
- 0.8-1.2: Creative tasks

### 5. Define Tools (If Needed)

If your agent needs to perform actions or retrieve data:

```typescript
import { tool } from '@openai/agents';
import { z } from 'zod';

const getInvoice = tool({
  name: 'get_invoice',
  description: 'Retrieve invoice details by invoice ID',
  parameters: z.object({
    invoiceId: z.string().describe('Invoice ID in format INV-XXXXX'),
  }),
  execute: async ({ invoiceId }, ctx) => {
    const invoice = await ctx.context.db.getInvoice(invoiceId);
    if (!invoice) {
      return `Error: Invoice ${invoiceId} not found`;
    }
    return invoice;
  },
});
```

See [workflows/add-tool.md](add-tool.md) for detailed tool creation.

### 6. Create Agent

```typescript
import { Agent } from '@openai/agents';

const billingAgent = new Agent({
  name: 'Billing Specialist',
  instructions: instructions,
  model: 'gpt-4.1',
  tools: [getInvoice, processRefund, updatePayment],
});
```

### 7. Test Agent

```typescript
import { run } from '@openai/agents';

const result = await run(
  billingAgent,
  'What is the status of invoice INV-12345?',
  {
    context: {
      userId: 'test-user',
      db: database,
    },
  }
);

console.log(result.finalOutput);
```

### 8. Add Type Safety (Recommended)

Define context type:

```typescript
interface BillingContext {
  userId: string;
  db: Database;
  stripe: Stripe;
}

const billingAgent = new Agent<BillingContext>({
  name: 'Billing Specialist',
  instructions: (ctx) => {
    return `You are assisting user ${ctx.context.userId}...`;
  },
  tools: [typedTools],
});
```

### 9. Add Guardrails (Optional)

For safety-critical agents:

```typescript
import { InputGuardrail } from '@openai/agents';

const authGuardrail: InputGuardrail = {
  name: 'Authentication Check',
  execute: async ({ context }) => {
    const isAuth = await verifyUser(context.userId);
    return {
      tripwireTriggered: !isAuth,
    };
  },
};

const billingAgent = new Agent({
  // ... other config
  inputGuardrails: [authGuardrail],
});
```

See [workflows/add-guardrails.md](add-guardrails.md) for details.

### 10. Add Structured Output (Optional)

For agents that return data to other systems:

```typescript
const ResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  invoiceId: z.string().optional(),
});

const billingAgent = new Agent({
  // ... other config
  outputType: ResponseSchema,
});
```

See [workflows/add-structured-output.md](add-structured-output.md) for details.

## Complete Example

```typescript
import { Agent, run, tool } from '@openai/agents';
import { z } from 'zod';

// Context type
interface BillingContext {
  userId: string;
  db: Database;
  stripe: Stripe;
}

// Tools
const getInvoice = tool({
  name: 'get_invoice',
  description: 'Get invoice details',
  parameters: z.object({
    invoiceId: z.string(),
  }),
  execute: async ({ invoiceId }, ctx?: RunContext<BillingContext>) => {
    return await ctx.context.db.getInvoice(invoiceId);
  },
});

// Agent
const billingAgent = new Agent<BillingContext>({
  name: 'Billing Specialist',
  instructions: `You are a billing specialist for Acme SaaS.
Handle invoice questions, refunds, and payment issues.
Be professional, empathetic, and concise.`,
  model: 'gpt-4.1',
  tools: [getInvoice],
});

// Usage
const result = await run(
  billingAgent,
  'Show me invoice INV-12345',
  {
    context: {
      userId: 'user-123',
      db: database,
      stripe: stripeClient,
    },
  }
);
```

## Verification

**Success criteria**:
- ✓ Agent responds appropriately to test inputs
- ✓ Tools are called correctly
- ✓ Instructions are clear and specific
- ✓ TypeScript types compile without errors
- ✓ Guardrails trigger as expected (if used)

**Test cases**:
1. Basic query: "What is my invoice total?"
2. Tool usage: "Show me invoice INV-123"
3. Out of scope: "How do I reset my password?" (should decline)
4. Error handling: "Show me invoice INVALID" (should handle gracefully)

## Next Steps

- Add to multi-agent system: [workflows/implement-handoff.md](implement-handoff.md)
- Optimize performance: [workflows/optimize-agent.md](optimize-agent.md)
- Add observability: [workflows/enable-tracing.md](enable-tracing.md)
