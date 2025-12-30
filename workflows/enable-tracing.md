# Enable Tracing and Observability

Set up tracing to debug and monitor agents.

<required_reading>
- [references/tracing.md](../references/tracing.md) - Tracing configuration
</required_reading>

## Enable Tracing

Tracing is **enabled by default**. To explicitly control:

```typescript
import { setTracingDisabled } from '@openai/agents';

setTracingDisabled(false);  // Enable (default)
setTracingDisabled(true);   // Disable
```

## Export to Dashboard

```typescript
import { setTracingExportApiKey } from '@openai/agents';

setTracingExportApiKey(process.env.OPENAI_API_KEY);
```

View traces at OpenAI dashboard.

## Enable Debug Logging

```bash
# In terminal
export DEBUG=openai-agents*

# Then run your agent
node your-script.js
```

## Hide Sensitive Data

```bash
export OPENAI_AGENTS_DONT_LOG_MODEL_DATA=1
export OPENAI_AGENTS_DONT_LOG_TOOL_DATA=1
```

## What Gets Traced

- Agent execution start/end
- Tool calls and results
- Handoffs between agents
- Guardrail execution and results
- Model calls and responses
- Errors and failures
- Token usage

## Custom Logging

```typescript
const myTool = tool({
  name: 'important_tool',
  execute: async (args, ctx) => {
    console.log('[TOOL START]', args);

    const result = await performAction(args);

    console.log('[TOOL END]', result);
    return result;
  },
});
```

## Interpreting Traces

**Look for**:
- Which tools were called in what order
- Tool call parameters and results
- Why handoffs occurred
- Token usage breakdown
- Latency per step
- Guardrail triggers

**Common findings**:
- Agent loops (same tool repeatedly)
- Wrong tool selected
- Handoff to wrong specialist
- Excessive tokens
- Slow tool execution
- Guardrail false positives

## Production Tracing

**Best practices**:
- Enable in development (always)
- Sample in production (e.g., 1% of requests)
- Export for analysis
- Monitor for errors
- Alert on guardrail triggers
- Track token costs

**Privacy**:
- PII may appear in traces
- Use `DONT_LOG` flags in sensitive environments
- Redact before export if needed

## Example Setup

```typescript
// config/tracing.ts
import {
  setTracingDisabled,
  setTracingExportApiKey,
} from '@openai/agents';

export function setupTracing() {
  const env = process.env.NODE_ENV;

  if (env === 'development') {
    setTracingDisabled(false);
    setTracingExportApiKey(process.env.OPENAI_API_KEY);
  } else if (env === 'production') {
    // Sample 1% of production traffic
    const shouldTrace = Math.random() < 0.01;
    setTracingDisabled(!shouldTrace);

    if (shouldTrace) {
      setTracingExportApiKey(process.env.OPENAI_API_KEY);
    }
  }
}
```

## Verification

- ✓ Traces visible in dashboard
- ✓ Tool calls logged
- ✓ Handoffs visible
- ✓ Token usage tracked
- ✓ Errors captured
- ✓ Sensitive data protected
