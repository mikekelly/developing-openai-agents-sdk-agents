# OpenAI Agents SDK Architecture

## Design Philosophy

The OpenAI Agents SDK is designed around **minimal abstractions** and **composability**. Unlike heavyweight frameworks that provide pre-built agent types and orchestration systems, this SDK gives you primitives that you compose programmatically.

### Core Primitives

**Agent**: An LLM instance with configuration
- Instructions (system prompt)
- Tools (callable functions)
- Handoffs (delegation targets)
- Guardrails (validators)
- Output schema (structured responses)

**Tool**: A function the agent can call
- Name and description
- Zod parameter schema
- Execution function
- Optional approval requirement

**Run**: Execute an agent with input
- Returns final output
- Handles tool calls automatically
- Manages conversation state
- Supports streaming

**RunContext**: Dependency injection container
- User data
- Database connections
- External services
- Passed to tools and instruction functions

## Architecture Layers

```
┌─────────────────────────────────────┐
│     Your Application Code           │
│  (orchestration, business logic)    │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│     Agents SDK (primitives)         │
│  Agent, tool, run, handoff, etc.    │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│   OpenAI API (Responses/Chat)       │
│     LLM inference + tool calls      │
└─────────────────────────────────────┘
```

**Why this matters**: You control orchestration in your code. The SDK doesn't impose patterns - you choose whether to use manager, handoff, code-driven, or hybrid orchestration.

## Execution Model

### Single Agent Execution

```typescript
const result = await run(agent, input);
```

1. Agent receives input (string or conversation items)
2. Input guardrails validate (parallel with LLM call if enabled)
3. LLM generates response with potential tool calls
4. SDK executes tools automatically
5. Results feed back to LLM
6. Loop continues until LLM outputs final text
7. Output guardrails validate final response
8. Result returned to caller

### Multi-Agent Execution

**Handoff Pattern** (ownership transfer):
```typescript
// Agent A → Agent B (B now owns the conversation)
const triageAgent = new Agent({
  handoffs: [specialistAgent],
});
```

**Manager Pattern** (delegation via tools):
```typescript
// Manager maintains control, delegates tasks
const manager = new Agent({
  tools: [specialistAgent.asTool(...)],
});
```

**Code-Driven** (explicit orchestration):
```typescript
// You control the flow
const step1 = await run(agent1, input);
const step2 = await run(agent2, step1.finalOutput);
```

## State Management

**Stateless by default**: Each `run()` call is independent. The agent doesn't remember previous conversations unless you pass conversation history explicitly.

**Resumable via state**: The result object contains `state` that can be passed to resume execution:
```typescript
const result1 = await run(agent, input);
// Later...
const result2 = await run(agent, result1.state);
```

**Context vs State**:
- **Context** (`RunContext<T>`): Dependencies for this execution (user data, DB connections)
- **State** (`RunState`): Conversation history and execution progress

## API Selection

The SDK supports two OpenAI APIs:

**Responses API** (default, recommended):
- Stateful: server maintains conversation history
- Supports stored prompts
- Built for agentic workflows
- Automatic tool loop handling

**Chat Completions API** (alternative):
- Stateless: you manage conversation history
- Standard chat completion interface
- Broader model support
- Manual tool loop handling

Switch with: `setOpenAIAPI('responses')` or `setOpenAIAPI('chat_completions')`

## Extension Points

The SDK is designed for extension:

**Custom tools**: Implement the Tool interface
**Custom guardrails**: Implement InputGuardrail or OutputGuardrail
**Custom orchestration**: Compose agents in your code
**Custom tracing**: Hook into tracing events
**Custom model providers**: Coming soon (currently OpenAI only)

## Performance Characteristics

**Parallel execution**:
- Input guardrails can run in parallel with LLM call (`runInParallel: true`)
- Multiple tools can execute in parallel (`parallelToolCalls: true`)

**Latency sources**:
1. LLM inference (largest factor)
2. Tool execution
3. Guardrail execution (if blocking)
4. Network round-trips

**Optimization strategies**:
- Use streaming for perceived responsiveness
- Enable parallel tool calls when safe
- Run guardrails in parallel
- Cache frequently-used prompts
- Use smaller/faster models when sufficient

## When to Use This SDK

**Good fit**:
- Building conversational AI applications
- Task automation with LLMs
- Multi-agent systems with clear delegation
- Applications requiring structured LLM output
- Human-in-the-loop workflows

**Not ideal for**:
- Simple single-shot LLM calls (use OpenAI SDK directly)
- Non-conversational batch processing
- Applications requiring non-OpenAI models (not yet supported)
- Real-time latency requirements (<100ms)

## Comparison to Other Frameworks

**vs LangChain**: More minimal, less abstraction, TypeScript-first, OpenAI-focused
**vs AutoGen**: Simpler orchestration, less autonomous, more predictable
**vs Crew AI**: Code-driven vs configuration-driven, less opinionated about roles
**vs raw OpenAI SDK**: Handles tool loops, handoffs, guardrails, tracing automatically
