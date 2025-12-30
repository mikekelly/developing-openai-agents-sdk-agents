# Handoffs: Agent Delegation Patterns

## What is a Handoff?

A handoff transfers conversation ownership from one agent to another. Unlike tools (where the calling agent maintains control), handoffs make the target agent the active participant.

```typescript
// Handoff: ownership transfers
const triageAgent = new Agent({
  name: 'Triage',
  handoffs: [billingAgent, supportAgent],
});

// Tool: caller maintains control
const managerAgent = new Agent({
  name: 'Manager',
  tools: [billingAgent.asTool(...)],
});
```

## Basic Handoff Configuration

```typescript
import { Agent } from '@openai/agents';

const billingAgent = new Agent({
  name: 'Billing Specialist',
  instructions: 'Handle billing, invoices, and payment questions.',
  tools: [checkInvoice, processRefund],
});

const supportAgent = new Agent({
  name: 'Tech Support',
  instructions: 'Help with technical issues and troubleshooting.',
  tools: [checkSystemStatus, runDiagnostics],
});

const triageAgent = new Agent({
  name: 'Triage',
  instructions: `You are the first point of contact.
Determine the nature of the customer's issue and hand off to:
- Billing Specialist: for billing, payment, or invoice questions
- Tech Support: for technical problems or feature questions

Handoff as soon as you understand the category.`,
  handoffs: [billingAgent, supportAgent],
});
```

## Handoff Mechanics

When an agent hands off:

1. LLM decides to transfer (based on instructions and available handoffs)
2. Conversation history transfers to target agent
3. Target agent becomes active
4. Target agent can hand off to others or return control
5. Original agent sees final output when control returns

```typescript
const result = await run(triageAgent, 'I need a refund for order 12345');

// Execution flow:
// 1. triageAgent receives message
// 2. triageAgent hands off to billingAgent (sees "refund")
// 3. billingAgent handles the conversation
// 4. billingAgent returns final response
// 5. result.finalOutput contains billingAgent's response
// 6. result.lastAgent === billingAgent
```

## Handoff vs Tool (asTool)

### Handoff Pattern (Triage/Routing)

```typescript
const triage = new Agent({
  name: 'Triage',
  instructions: 'Route to specialist based on query type',
  handoffs: [specialist1, specialist2],
});

// ✓ Specialist owns the conversation
// ✓ Specialist decides when task is complete
// ✓ Good for: customer service, routing, specialization
```

### Manager Pattern (Delegation)

```typescript
const manager = new Agent({
  name: 'Manager',
  instructions: 'Break down tasks and delegate to specialists',
  tools: [
    specialist1.asTool({ toolName: 'ask_specialist1', ... }),
    specialist2.asTool({ toolName: 'ask_specialist2', ... }),
  ],
});

// ✓ Manager maintains control
// ✓ Manager decides when to consult specialists
// ✓ Manager can call multiple specialists
// ✓ Good for: complex workflows, multi-step tasks, coordination
```

## When to Use Which

**Use Handoffs when**:
- Clear domain separation (billing vs. support vs. sales)
- Specialist needs extended conversation with user
- One agent handles entire workflow once engaged
- Example: customer service triage

**Use asTool when**:
- Central orchestrator coordinates multiple steps
- Need to consult multiple specialists for one task
- Caller needs to process/combine results
- Example: research agent → writer agent → reviewer agent

## Input Filters

Control what conversation history transfers during handoff:

```typescript
import { handoff, removeAllTools } from '@openai/agents';

const filteredHandoff = handoff(targetAgent, {
  inputFilter: removeAllTools,  // Remove tool calls from history
});

const triageAgent = new Agent({
  handoffs: [filteredHandoff],
});
```

### Built-in Filters

**removeAllTools**: Strips all tool calls from conversation history
```typescript
inputFilter: removeAllTools
```

### Custom Filters

```typescript
const customHandoff = handoff(targetAgent, {
  inputFilter: (conversationItems) => {
    // Only pass last 3 messages
    return conversationItems.slice(-3);
  },
});
```

```typescript
const sensitiveFilter = handoff(targetAgent, {
  inputFilter: (items) => {
    // Remove internal notes
    return items.filter(item =>
      !(item.role === 'assistant' && item.content.includes('[INTERNAL]'))
    );
  },
});
```

### When to Use Filters

**Remove tool history**:
- Target agent doesn't need to know how triage agent made decisions
- Reduce token usage
- Simplify context for specialist

**Limit conversation length**:
- Long conversations before handoff
- Token limits
- Focus specialist on recent context

**Remove sensitive data**:
- Internal reasoning
- System prompts exposed in history
- Private user data not needed by specialist

## Recommended Prompt Prefix

The SDK provides a recommended prompt for agents that receive handoffs:

```typescript
import { RECOMMENDED_PROMPT_PREFIX } from '@openai/agents-core/extensions';

const specialistAgent = new Agent({
  name: 'Billing Specialist',
  instructions: `${RECOMMENDED_PROMPT_PREFIX}

You are a billing specialist. Handle invoice and payment questions.
You have access to: [list tools]
When finished, summarize the resolution.`,
});
```

**What it does**: Instructs the agent on how to handle handoff context and when to return control.

## Return to Caller

Agents can explicitly return control:

```typescript
const specialist = new Agent({
  name: 'Specialist',
  instructions: `Handle the specific task.
When complete, return control to the previous agent.
If you cannot help, return control immediately.`,
});
```

The LLM learns to "hand back" when:
- Task is complete
- Agent cannot help (out of scope)
- Need to escalate differently

## Multi-Level Handoffs

Agents can hand off to agents that can hand off to others:

```typescript
const l3Support = new Agent({
  name: 'L3 Engineering',
  instructions: 'Handle complex technical issues',
});

const l2Support = new Agent({
  name: 'L2 Support',
  instructions: 'Handle technical issues. Escalate complex cases to L3.',
  handoffs: [l3Support],
});

const l1Support = new Agent({
  name: 'L1 Support',
  instructions: 'First-line support. Escalate technical issues to L2.',
  handoffs: [l2Support],
});

const triage = new Agent({
  name: 'Triage',
  handoffs: [l1Support],
});

// Flow: triage → L1 → L2 → L3 (if needed)
```

## Handoff Decision Making

The LLM decides to handoff based on:

1. **Instructions**: Clear guidance on when to handoff
2. **Handoff descriptions**: If using explicit handoff objects
3. **Conversation context**: User's query content

### Implicit Handoffs (Simple)

```typescript
const agent = new Agent({
  name: 'Triage',
  instructions: 'Hand off billing questions to Billing Specialist',
  handoffs: [billingSpecialist],  // Agent name used as description
});
```

### Explicit Handoffs (Detailed)

```typescript
import { handoff } from '@openai/agents';

const agent = new Agent({
  name: 'Triage',
  instructions: 'Route customer to appropriate specialist',
  handoffs: [
    handoff(billingAgent, {
      description: 'Billing Specialist - handles invoices, payments, refunds, and subscription changes',
    }),
    handoff(supportAgent, {
      description: 'Technical Support - handles bugs, features, integrations, and troubleshooting',
    }),
  ],
});
```

**Detailed descriptions help the LLM make better routing decisions.**

## Testing Handoffs

```typescript
// Test: verify routing logic
const result = await run(triageAgent, 'I need a refund');
assert(result.lastAgent.name === 'Billing Specialist');

const result2 = await run(triageAgent, 'The API is returning errors');
assert(result2.lastAgent.name === 'Tech Support');
```

## Handoff State Management

The result object tells you which agent produced the final output:

```typescript
const result = await run(triageAgent, input);

console.log(result.lastAgent.name);  // Which agent handled it?
console.log(result.finalOutput);     // What did they say?

// Resume conversation with the same agent
const followUp = await run(triageAgent, result.state);
// Conversation continues with whoever is currently active
```

## Common Patterns

### Pattern: Triage + Specialists

```typescript
const triage = new Agent({
  name: 'Triage',
  instructions: 'Quickly categorize and route to specialist',
  handoffs: [sales, support, billing],
});
```

**When**: Customer service, help desk, general inquiries

### Pattern: Escalation Chain

```typescript
const l1 = new Agent({
  instructions: 'Try to resolve. Escalate if needed.',
  handoffs: [l2],
});

const l2 = new Agent({
  instructions: 'Handle escalated issues. Escalate critical cases.',
  handoffs: [l3],
});
```

**When**: Support tiers, approval chains

### Pattern: Handoff + Return

```typescript
const consultant = new Agent({
  instructions: 'Provide expertise, then return control',
  // No handoffs - dead end, will return
});

const main = new Agent({
  instructions: 'Consult specialist for complex questions',
  handoffs: [consultant],
});

// main → consultant → main (returns)
```

**When**: Consultation, temporary specialist engagement

## Anti-Patterns

### ❌ Handoff for Every Tool

```typescript
// Bad: handoff for simple lookup
const agent = new Agent({
  handoffs: [weatherAgent, timeAgent, calculatorAgent],
});

// Good: use tools for simple tasks
const agent = new Agent({
  tools: [getWeather, getTime, calculate],
});
```

**Why**: Handoffs add overhead. Use tools for straightforward function calls.

### ❌ Circular Handoffs

```typescript
// Bad: can create loops
const agent1 = new Agent({
  handoffs: [agent2],
});

const agent2 = new Agent({
  handoffs: [agent1],  // Can bounce back and forth
});
```

**Solution**: Use clear instructions about when to return vs. when to handoff. Set maxTurns safety limit.

### ❌ Too Many Handoff Options

```typescript
// Bad: decision paralysis
const triage = new Agent({
  handoffs: [agent1, agent2, agent3, agent4, agent5, agent6, agent7],
});

// Better: hierarchical
const triage = new Agent({
  handoffs: [techSupport, billing],  // Clear categories
});

const techSupport = new Agent({
  handoffs: [bugReports, featureRequests, integrations],  // Subcategories
});
```

**Why**: LLMs struggle with too many choices. Keep handoff options focused (3-5 max at each level).
