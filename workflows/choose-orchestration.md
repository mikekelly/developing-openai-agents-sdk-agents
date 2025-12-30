# Choose Orchestration Pattern

Select the right pattern for coordinating multiple agents.

<required_reading>
- [references/orchestration.md](../references/orchestration.md) - All patterns and tradeoffs
</required_reading>

## Decision Tree

**Start here**: Do you need multiple agents?
- No → Use single agent
- Yes → Continue

**Is the workflow deterministic/fixed?**
- Yes → Use **Code-Driven** orchestration
- No → Continue

**Does one agent coordinate multiple steps?**
- Yes → Use **Manager Pattern** (agents as tools)
- No → Continue

**Do specialists own their domain conversations?**
- Yes → Use **Handoff Pattern** (triage/routing)
- Unsure → Start with **Manager Pattern** (more control)

## Pattern Summaries

### Code-Driven

**When**: Fixed workflow, sequential or parallel steps
```typescript
const step1 = await run(agent1, input);
const step2 = await run(agent2, step1.finalOutput);
```

**Pros**: Full control, predictable, easy to test
**Cons**: Not adaptive, more code to maintain

### Manager Pattern

**When**: Complex multi-step tasks, need coordination
```typescript
const manager = new Agent({
  tools: [
    agent1.asTool(...),
    agent2.asTool(...),
  ],
});
```

**Pros**: Manager adapts, central orchestration
**Cons**: Manager must be sophisticated

### Handoff Pattern

**When**: Clear domain separation, specialists own workflow
```typescript
const triage = new Agent({
  handoffs: [specialist1, specialist2],
});
```

**Pros**: Simple routing, focused specialists
**Cons**: Less coordination between specialists

## Examples

**Customer Service** → Handoff Pattern
```
Triage → [Sales, Support, Billing]
```

**Content Creation** → Manager Pattern
```
Manager → [Research, Write, Review]
```

**Data Pipeline** → Code-Driven
```
Extract → Transform → Load (sequential)
```

**Multi-source Analysis** → Code-Driven
```
[Source1, Source2, Source3] → Synthesize (parallel then sequential)
```

## Quick Reference

| Need | Pattern |
|------|---------|
| Fixed workflow | Code-Driven |
| Parallel execution | Code-Driven |
| Central coordinator | Manager |
| Domain routing | Handoff |
| Multi-step with adaptation | Manager |
| Simple triage | Handoff |
| Complex dependencies | Code-Driven or Manager |

## Start Simple

Begin with simplest pattern that works:
1. Single agent
2. Code-driven (if multiple steps)
3. Manager or Handoff (if agents decide flow)

Add complexity only when needed.
