# Agent Configuration and Lifecycle

## Agent Definition

An agent combines an LLM with configuration that determines its behavior:

```typescript
import { Agent } from '@openai/agents';

const agent = new Agent({
  name: 'Assistant',              // Required: human-readable identifier
  instructions: 'System prompt',   // Required: string or function
  model: 'gpt-4.1',               // Optional: defaults to gpt-4.1
  modelSettings: { temperature: 0.7 },
  tools: [],
  handoffs: [],
  outputType: zodSchema,
  inputGuardrails: [],
  outputGuardrails: [],
});
```

## Instructions (System Prompt)

### Static Instructions

```typescript
const agent = new Agent({
  instructions: `You are a customer support agent.
You have access to order history and can process refunds.
Always be polite and empathetic.`,
});
```

### Dynamic Instructions

Instructions can be a function that receives runtime context:

```typescript
function buildInstructions(runContext: RunContext<UserContext>) {
  const user = runContext.context;
  return `You are helping ${user.name} (ID: ${user.id}).
Their account tier is ${user.tier}.
${user.tier === 'premium' ? 'You can offer expedited support.' : 'Follow standard support procedures.'}`;
}

const agent = new Agent({
  instructions: buildInstructions,
});
```

**When to use dynamic instructions**:
- Personalizing prompts based on user data
- Including real-time context (current date, inventory levels)
- A/B testing different prompts
- Adapting based on conversation state

### Instruction Best Practices

**Be specific about role and constraints**:
```typescript
// Vague
instructions: 'You are helpful.'

// Specific
instructions: `You are a technical support agent for Acme SaaS.
You can:
- Search our knowledge base
- Check system status
- Escalate to human support

You cannot:
- Access user passwords
- Make billing changes
- Promise features

If you're unsure, say so and offer to escalate.`
```

**Specify output format**:
```typescript
instructions: `Provide troubleshooting steps as:
1. Brief problem summary
2. Numbered diagnostic steps
3. Expected outcome
4. Escalation criteria

Keep responses under 200 words.`
```

**Include decision criteria**:
```typescript
instructions: `Escalate to human support if:
- User mentions legal action
- Issue affects >10 users
- User has been waiting >24 hours
- You've attempted 3+ solutions without success`
```

## Model Selection

### Available Models

- **gpt-4.1**: Default, good balance of capability and cost
- **gpt-4.1-mini**: Faster, cheaper, sufficient for simple tasks
- **gpt-5.2**: Most capable, supports reasoning effort and verbosity controls
- **o4**: Extended reasoning capabilities

### When to Use Which Model

**gpt-4.1-mini**:
- Simple classification tasks
- Structured data extraction
- Template filling
- High-volume, low-complexity interactions

**gpt-4.1**:
- General conversational AI
- Multi-step reasoning
- Balanced cost/performance
- Most use cases

**gpt-5.2**:
- Complex reasoning tasks
- Code generation and review
- Deep domain expertise required
- Use reasoning.effort controls

**o4**:
- Multi-step mathematical reasoning
- Complex logical deduction
- Scientific problem-solving

## Model Settings

```typescript
const agent = new Agent({
  modelSettings: {
    temperature: 0.7,        // 0 = deterministic, 2 = creative
    topP: 0.9,               // Nucleus sampling
    maxTokens: 1000,         // Limit response length
    frequencyPenalty: 0.5,   // Reduce repetition
    presencePenalty: 0.5,    // Encourage topic diversity

    // Tool behavior
    toolChoice: 'auto',      // 'auto' | 'required' | 'none' | toolName
    parallelToolCalls: true, // Allow simultaneous tool execution

    // GPT-5 specific
    reasoning: { effort: 'medium' },  // 'low' | 'medium' | 'high'
    text: { verbosity: 'medium' },    // Response length guidance
  },
});
```

### Temperature Guidelines

- **0.0-0.3**: Deterministic, factual tasks (data extraction, classification)
- **0.4-0.7**: Balanced creativity (customer support, tutoring)
- **0.8-1.2**: Creative generation (writing, brainstorming)
- **1.3-2.0**: Highly creative, unpredictable (not recommended for production)

## Tool Use Behavior

Control what happens after tools execute:

```typescript
// Default: continue calling tools until LLM outputs text
const agent = new Agent({
  toolUseBehavior: 'run_llm_again',
});

// Stop after first tool call
const agent = new Agent({
  toolUseBehavior: 'stop_on_first_tool',
});

// Stop when specific tool is called
const agent = new Agent({
  toolUseBehavior: { stopAtToolNames: ['final_answer'] },
});

// Custom logic
const agent = new Agent({
  toolUseBehavior: (context, toolResults) => {
    if (toolResults.some(r => r.error)) {
      return 'stop'; // Don't continue on errors
    }
    return 'run_llm_again';
  },
});
```

**Use cases for stopping behavior**:
- Implementing structured workflows (agent chooses next step)
- Debugging (inspect tool results before continuing)
- Cost control (limit LLM calls)
- Custom retry logic

## Agent Methods

### Clone Agent

Create a variant of an agent with modified configuration:

```typescript
const baseAgent = new Agent({
  name: 'Support',
  instructions: 'Default support instructions',
  tools: [searchKb, checkStatus],
});

// Premium support variant
const premiumAgent = baseAgent.clone({
  name: 'Premium Support',
  instructions: 'Premium support with priority handling',
  tools: [...baseAgent.tools, escalateToVIP],
});
```

**When to use clone**:
- A/B testing different prompts
- Tier-based agent variants (free vs. premium)
- Incremental agent development (add features progressively)

### Agent as Tool

Expose an agent as a callable tool (manager pattern):

```typescript
const specialist = new Agent({
  name: 'Billing Specialist',
  instructions: 'Handle billing questions',
  tools: [checkInvoice, processRefund],
});

const manager = new Agent({
  name: 'Manager',
  instructions: 'Route queries to specialists',
  tools: [
    specialist.asTool({
      toolName: 'ask_billing',
      toolDescription: 'Consult the billing specialist for invoice and payment questions',
    }),
  ],
});
```

**Manager retains control**: The manager agent decides when to call the specialist and receives the specialist's output as a tool result.

## Agent Lifecycle

```
Create Agent → Run → [Tool Calls] → Final Output
     ↓                   ↓
  Clone?            Guardrails?
```

**Create**: Define agent configuration
**Run**: Execute with input, context, options
**Tool Calls**: Automatic loop until agent outputs text
**Final Output**: Validated by output guardrails, returned to caller

## Agent Naming Conventions

**Good names** clearly indicate the agent's role:
- `TriageAgent` - Routes conversations
- `BillingSpecialist` - Handles billing domain
- `CodeReviewer` - Reviews code

**Avoid generic names**:
- `Agent1`, `Agent2` (no semantic meaning)
- `Assistant` (too vague when you have multiple agents)

Names appear in logs and traces - make them meaningful for debugging.

## Context Access in Instructions

```typescript
interface UserContext {
  userId: string;
  tier: 'free' | 'premium';
  locale: string;
}

const agent = new Agent<UserContext>({
  instructions: (ctx) => {
    const { userId, tier, locale } = ctx.context;
    return `User: ${userId}, Tier: ${tier}, Language: ${locale}`;
  },
});

await run(agent, input, {
  context: { userId: '123', tier: 'premium', locale: 'en-US' },
});
```

**Type safety**: Parameterize Agent with your context type for compile-time checking.
