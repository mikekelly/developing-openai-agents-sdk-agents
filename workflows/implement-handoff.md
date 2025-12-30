# Implement Agent Handoffs

Set up delegation between agents where ownership transfers.

<required_reading>
- [references/handoffs.md](../references/handoffs.md) - Handoff mechanics and patterns
- [references/orchestration.md](../references/orchestration.md) - When to use handoffs vs other patterns
</required_reading>

## Steps

### 1. Identify Handoff Pattern

**Triage/Routing**: Initial agent routes to specialists
```typescript
triage → [specialist1, specialist2, specialist3]
```

**Escalation**: L1 → L2 → L3
```typescript
l1Support → l2Support → l3Engineering
```

### 2. Create Specialist Agents

```typescript
const billingAgent = new Agent({
  name: 'Billing Specialist',
  instructions: 'Handle billing, invoices, and payment questions.',
  tools: [getInvoice, processRefund],
});

const supportAgent = new Agent({
  name: 'Tech Support',
  instructions: 'Handle technical issues and troubleshooting.',
  tools: [checkStatus, runDiagnostics],
});
```

### 3. Create Triage Agent with Handoffs

```typescript
const triageAgent = new Agent({
  name: 'Triage',
  instructions: `You are the first point of contact.
Quickly determine the issue type and hand off to the appropriate specialist:
- Billing Specialist: for invoices, payments, refunds, subscriptions
- Tech Support: for bugs, features, integrations, troubleshooting

Hand off as soon as you understand the category. Don't try to solve the issue yourself.`,
  handoffs: [billingAgent, supportAgent],
});
```

### 4. Test Routing

```typescript
// Test billing route
const result1 = await run(triageAgent, 'I need a refund');
expect(result1.lastAgent.name).toBe('Billing Specialist');

// Test support route
const result2 = await run(triageAgent, 'The API is broken');
expect(result2.lastAgent.name).toBe('Tech Support');
```

### 5. Add Input Filters (Optional)

Remove tool call history before handoff:

```typescript
import { handoff, removeAllTools } from '@openai/agents';

const triageAgent = new Agent({
  name: 'Triage',
  handoffs: [
    handoff(billingAgent, {
      inputFilter: removeAllTools,  // Specialist doesn't see triage's tool calls
    }),
    handoff(supportAgent, {
      inputFilter: removeAllTools,
    }),
  ],
});
```

Custom filter:

```typescript
const customHandoff = handoff(specialist, {
  inputFilter: (items) => {
    // Only pass last 5 messages
    return items.slice(-5);
  },
});
```

### 6. Multi-Level Handoffs

```typescript
const l3Support = new Agent({
  name: 'L3 Engineering',
  instructions: 'Handle complex engineering issues',
});

const l2Support = new Agent({
  name: 'L2 Support',
  instructions: 'Handle technical issues. Escalate to L3 for complex cases.',
  handoffs: [l3Support],
});

const l1Support = new Agent({
  name: 'L1 Support',
  instructions: 'First-line support. Escalate to L2 for technical issues.',
  handoffs: [l2Support],
});

// Flow: L1 → L2 → L3 (as needed)
```

### 7. Add Recommended Prompt (For Specialists)

```typescript
import { RECOMMENDED_PROMPT_PREFIX } from '@openai/agents-core/extensions';

const specialist = new Agent({
  name: 'Specialist',
  instructions: `${RECOMMENDED_PROMPT_PREFIX}

Your specific instructions here...`,
});
```

## Complete Example

```typescript
import { Agent, run, handoff, removeAllTools } from '@openai/agents';

// Specialists
const billing = new Agent({
  name: 'Billing Specialist',
  instructions: 'Handle all billing matters professionally.',
  tools: [getInvoice, processRefund, updatePayment],
});

const support = new Agent({
  name: 'Tech Support',
  instructions: 'Troubleshoot technical issues thoroughly.',
  tools: [checkStatus, runDiagnostics, createTicket],
});

// Triage with handoffs
const triage = new Agent({
  name: 'Triage',
  instructions: `Route to appropriate specialist:
- Billing Specialist: invoices, payments, refunds, billing questions
- Tech Support: bugs, errors, features, technical questions`,
  handoffs: [
    handoff(billing, { inputFilter: removeAllTools }),
    handoff(support, { inputFilter: removeAllTools }),
  ],
});

// Usage
const result = await run(triage, 'I need help with invoice INV-123');
console.log(result.lastAgent.name);  // "Billing Specialist"
console.log(result.finalOutput);
```

## Verification

**Success criteria**:
- ✓ Triage routes billing questions to billing agent
- ✓ Triage routes support questions to support agent
- ✓ Specialist handles the complete conversation
- ✓ result.lastAgent reflects the correct specialist
- ✓ Handoffs happen quickly (triage doesn't over-engage)

## Troubleshooting

**Issue**: Triage doesn't hand off
**Fix**: Make instructions more explicit about when to hand off

**Issue**: Wrong specialist selected
**Fix**: Improve specialist descriptions in handoff or triage instructions

**Issue**: Agents loop between each other
**Fix**: Remove circular handoffs, add terminal agents, set maxTurns
