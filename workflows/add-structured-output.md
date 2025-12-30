# Add Structured Output

Configure agent to return typed data instead of free text.

<required_reading>
- [references/structured-output.md](../references/structured-output.md) - Zod schemas and patterns
</required_reading>

## Steps

### 1. Define Output Schema

```typescript
import { z } from 'zod';

const OutputSchema = z.object({
  field1: z.string().describe('Description of field1'),
  field2: z.number(),
  field3: z.array(z.string()).optional(),
});
```

### 2. Add to Agent

```typescript
const agent = new Agent({
  name: 'Data Extractor',
  instructions: 'Extract structured information from text',
  outputType: OutputSchema,
});
```

### 3. Run and Get Typed Output

```typescript
const result = await run(agent, input);

// result.finalOutput is typed!
const output: z.infer<typeof OutputSchema> = result.finalOutput;
console.log(output.field1);  // TypeScript knows this exists
```

## Common Schemas

**Classification**:
```typescript
z.object({
  category: z.enum(['technical', 'billing', 'sales']),
  confidence: z.number().min(0).max(1),
})
```

**Data Extraction**:
```typescript
z.object({
  name: z.string(),
  email: z.string().email(),
  phone: z.string().optional(),
  interests: z.array(z.string()),
})
```

**Decision Making**:
```typescript
z.object({
  decision: z.enum(['approve', 'reject', 'needs_review']),
  reason: z.string(),
  confidence: z.number(),
  nextSteps: z.array(z.string()),
})
```

## Complete Example

```typescript
import { Agent, run } from '@openai/agents';
import { z } from 'zod';

const AnalysisSchema = z.object({
  sentiment: z.enum(['positive', 'neutral', 'negative'])
    .describe('Overall sentiment of the feedback'),
  topics: z.array(z.string())
    .describe('Main topics mentioned'),
  actionRequired: z.boolean()
    .describe('Whether this feedback requires follow-up'),
  priority: z.enum(['low', 'medium', 'high'])
    .describe('Urgency level'),
  summary: z.string().max(200)
    .describe('Brief summary in 1-2 sentences'),
});

const analyzer = new Agent({
  name: 'Feedback Analyzer',
  instructions: 'Analyze customer feedback and extract key information',
  outputType: AnalysisSchema,
});

const result = await run(analyzer, 'The product is great but shipping was slow');

console.log(result.finalOutput.sentiment);  // 'positive' or 'neutral'
console.log(result.finalOutput.priority);   // 'low', 'medium', or 'high'
```

## With Tools

Agent can use tools AND return structured output:

```typescript
const agent = new Agent({
  tools: [searchTool, lookupTool],
  outputType: z.object({
    findings: z.array(z.string()),
    recommendation: z.string(),
  }),
  instructions: 'Use tools to research, then return structured findings',
});
```

## Verification

- ✓ Output matches schema
- ✓ TypeScript types work correctly
- ✓ Required fields are always present
- ✓ Optional fields work as expected
- ✓ Validation catches invalid outputs
