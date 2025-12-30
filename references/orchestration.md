# Orchestration Patterns

## Three Main Patterns

### 1. Manager Pattern (Agents as Tools)

Central agent delegates tasks to specialists via tools. Manager maintains control throughout.

```typescript
const manager = new Agent({
  name: 'Task Manager',
  instructions: 'Break down requests and coordinate specialist tools',
  tools: [
    researchAgent.asTool({
      toolName: 'research_topic',
      toolDescription: 'Research a topic thoroughly',
    }),
    writerAgent.asTool({
      toolName: 'write_content',
      toolDescription: 'Write content based on research',
    }),
    reviewerAgent.asTool({
      toolName: 'review_content',
      toolDescription: 'Review and improve content',
    }),
  ],
});

// Manager orchestrates: research → write → review
const result = await run(manager, 'Create an article about AI agents');
```

**When to use**:
- Complex multi-step workflows
- Manager needs to process intermediate results
- Sequential dependencies between steps
- Central coordination required

**Pros**:
- Clear control flow
- Manager can adapt based on results
- Easy to debug (manager's reasoning visible)

**Cons**:
- Manager must be sophisticated enough to orchestrate
- Can be verbose (manager decides each step)

### 2. Handoff Pattern (Triage/Routing)

Initial agent routes to specialists who own the conversation.

```typescript
const triage = new Agent({
  name: 'Triage',
  instructions: 'Quickly identify topic and route to specialist',
  handoffs: [salesAgent, supportAgent, billingAgent],
});

// Triage routes, specialist takes over
const result = await run(triage, 'I need help with my invoice');
// → billingAgent handles the entire conversation
```

**When to use**:
- Clear domain separation
- Specialist handles complete workflow
- Customer service scenarios
- One-to-one user-to-specialist mapping

**Pros**:
- Specialist fully focused on their domain
- Simple routing logic
- Efficient token usage per specialist

**Cons**:
- Less coordinated for multi-domain tasks
- Harder to combine multiple specialists

### 3. Code-Driven Orchestration

You control the workflow explicitly in code.

```typescript
// Sequential
const research = await run(researchAgent, topic);
const draft = await run(writerAgent, research.finalOutput);
const final = await run(reviewerAgent, draft.finalOutput);

// Parallel
const [analysis, market] = await Promise.all([
  run(analysisAgent, topic),
  run(marketAgent, topic),
]);
const synthesis = await run(synthesisAgent, { analysis, market });

// Iterative
let quality = 0;
let content = await run(writerAgent, prompt);
while (quality < 0.8 && iterations < 5) {
  const review = await run(reviewerAgent, content.finalOutput);
  quality = review.finalOutput.score;
  if (quality < 0.8) {
    content = await run(improverAgent, {
      content: content.finalOutput,
      feedback: review.finalOutput.feedback,
    });
  }
  iterations++;
}
```

**When to use**:
- Deterministic workflows
- Complex control flow (loops, conditionals)
- Need to process results between steps
- External system integration between steps

**Pros**:
- Full control over execution
- Predictable behavior
- Easy to test individual steps
- Can integrate non-AI systems

**Cons**:
- No agent-driven adaptation
- More code to maintain

## Decision Matrix

| Pattern | Best For | Control | Flexibility |
|---------|----------|---------|-------------|
| Manager | Multi-step tasks | Manager decides | High (agent-driven) |
| Handoff | Domain routing | Specialist decides | Medium (domain-focused) |
| Code-Driven | Fixed workflows | You decide | Low (deterministic) |

## Hybrid Patterns

### Code + Manager

```typescript
// Phase 1: Research (code-driven parallel)
const [tech, market, user] = await Promise.all([
  run(techResearcher, topic),
  run(marketResearcher, topic),
  run(userResearcher, topic),
]);

// Phase 2: Synthesis (manager coordinates)
const manager = new Agent({
  tools: [writerAgent.asTool(...), editorAgent.asTool(...)],
});

const final = await run(manager, {
  techResearch: tech.finalOutput,
  marketResearch: market.finalOutput,
  userResearch: user.finalOutput,
  task: 'Create comprehensive report',
});
```

### Manager + Handoff

```typescript
const specialist = new Agent({
  name: 'Deep Dive Specialist',
  handoffs: [domainExpert1, domainExpert2],  // Can escalate
});

const manager = new Agent({
  tools: [
    quickLookup,
    specialist.asTool(...),  // Delegates when needed
  ],
});
```

## Advanced Patterns

### Hierarchical Orchestration

```typescript
// Three layers: coordinator → managers → specialists
const coordinator = new Agent({
  tools: [
    contentManager.asTool(...),
    distributionManager.asTool(...),
  ],
});

const contentManager = new Agent({
  tools: [
    researcher.asTool(...),
    writer.asTool(...),
    editor.asTool(...),
  ],
});
```

### Feedback Loop

```typescript
let result = await run(generator, input);
for (let i = 0; i < maxIterations; i++) {
  const critique = await run(critic, result.finalOutput);
  if (critique.finalOutput.approved) break;

  result = await run(improver, {
    original: result.finalOutput,
    feedback: critique.finalOutput.suggestions,
  });
}
```

### Parallel-Sequential Hybrid

```typescript
// Phase 1: Parallel information gathering
const [info1, info2, info3] = await Promise.all([
  run(agent1, input),
  run(agent2, input),
  run(agent3, input),
]);

// Phase 2: Sequential refinement
let result = await run(combiner, { info1, info2, info3 });
result = await run(refiner, result.finalOutput);
result = await run(finalizer, result.finalOutput);
```

## Pattern Selection Guide

**Start simple**: Begin with single agent. Add complexity only when needed.

**Ask**:
1. **Is the workflow fixed?** → Code-driven
2. **Does one agent coordinate multiple steps?** → Manager
3. **Do specialists own their domains?** → Handoff
4. **Complex dependencies between steps?** → Code-driven or Manager
5. **Need runtime adaptation?** → Manager or Handoff
6. **Need parallel execution?** → Code-driven

## Anti-Patterns

**❌ Over-orchestration**: Don't use manager when single agent suffices
```typescript
// Bad: unnecessary orchestration
const manager = new Agent({
  tools: [trivialTask.asTool(...)],
});

// Good: direct execution
const result = await run(trivialTask, input);
```

**❌ Deep hierarchies**: Avoid >3 levels of nesting
```typescript
// Bad: too deep
coordinator → manager → subManager → specialist

// Good: flatten
coordinator → specialist1, specialist2, specialist3
```

**❌ Circular delegation**: Agents shouldn't delegate to each other in loops
```typescript
// Bad: potential infinite loop
agentA hands off to agentB
agentB hands off to agentA

// Good: clear terminal states
triage → specialist (specialist doesn't hand back)
```

## Testing Orchestration

```typescript
// Test workflow completion
const result = await run(orchestrator, input);
expect(result.finalOutput).toBeDefined();

// Test correct routing
const result = await run(triage, 'billing question');
expect(result.lastAgent.name).toBe('Billing Specialist');

// Test intermediate results (code-driven)
const step1 = await run(agent1, input);
expect(step1.finalOutput.status).toBe('analyzed');
const step2 = await run(agent2, step1.finalOutput);
expect(step2.finalOutput.status).toBe('completed');
```

## Performance Optimization

**Parallel when possible**:
```typescript
// Slow: sequential
const a = await run(agent1, input);
const b = await run(agent2, input);

// Fast: parallel
const [a, b] = await Promise.all([
  run(agent1, input),
  run(agent2, input),
]);
```

**Early termination**:
```typescript
const result = await run(agent, input);
if (result.finalOutput.confidence > 0.95) {
  return result;  // Skip expensive verification
}
const verified = await run(verifier, result.finalOutput);
```

**Caching**:
```typescript
const cache = new Map();

async function cachedRun(agent, input) {
  const key = JSON.stringify(input);
  if (cache.has(key)) return cache.get(key);

  const result = await run(agent, input);
  cache.set(key, result);
  return result;
}
```
