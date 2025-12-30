# Tracing and Observability

## Enable Tracing

Tracing is enabled by default. View traces at OpenAI dashboard.

```typescript
import { setTracingDisabled, setTracingExportApiKey } from '@openai/agents';

// Disable tracing
setTracingDisabled(true);

// Enable export to dashboard
setTracingExportApiKey(process.env.OPENAI_API_KEY);
```

## What Gets Traced

- Agent execution start/end
- Tool calls and results
- Handoffs between agents
- Guardrail execution
- Model calls and responses
- Errors and failures

## Debug Logging

```bash
# Enable verbose logging
export DEBUG=openai-agents*

# Hide sensitive data
export OPENAI_AGENTS_DONT_LOG_MODEL_DATA=1
export OPENAI_AGENTS_DONT_LOG_TOOL_DATA=1
```

## Interpreting Traces

**Look for**:
- Which tools were called and why
- When handoffs occurred
- Guardrail triggers
- Token usage per step
- Latency breakdown

**Common issues found in traces**:
- Agent loops (same tool called repeatedly)
- Wrong tool selected
- Handoff to wrong specialist
- Excessive token usage
- Slow tool execution

## Custom Logging

```typescript
const myTool = tool({
  name: 'important_action',
  execute: async (args, ctx) => {
    console.log('[TOOL] important_action called:', args);

    const result = await performAction(args);

    console.log('[TOOL] important_action result:', result);
    return result;
  },
});
```

## Tracing in Production

**Best practices**:
- Enable tracing in development
- Sample in production (e.g., 1% of requests)
- Export traces for analysis
- Monitor for errors and anomalies
- Set up alerts for guardrail triggers

**Privacy considerations**:
- PII may appear in traces
- Redact sensitive data before export
- Use `OPENAI_AGENTS_DONT_LOG_MODEL_DATA` in sensitive environments
