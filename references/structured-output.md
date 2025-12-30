# Structured Output with Zod

## Basic Structured Output

Force agent to return typed data:

```typescript
import { z } from 'zod';

const EventSchema = z.object({
  name: z.string(),
  date: z.string(),
  participants: z.array(z.string()),
  location: z.string().optional(),
});

const extractorAgent = new Agent({
  name: 'Event Extractor',
  instructions: 'Extract event information from text',
  outputType: EventSchema,
});

const result = await run(extractorAgent, 'Team meeting on Monday with Alice and Bob');

// result.finalOutput is typed!
const event: z.infer<typeof EventSchema> = result.finalOutput;
console.log(event.name);        // TypeScript knows this exists
console.log(event.participants); // ['Alice', 'Bob']
```

## When to Use Structured Output

**Data extraction**: Pulling structured data from unstructured text
**Classification**: Categorizing inputs
**Decision making**: Getting specific fields for downstream processing
**API responses**: Returning JSON to external systems
**Validation**: Ensuring output has required fields

## Complex Schemas

```typescript
const AnalysisSchema = z.object({
  sentiment: z.enum(['positive', 'neutral', 'negative']),
  confidence: z.number().min(0).max(1),
  topics: z.array(z.string()),
  entities: z.array(z.object({
    name: z.string(),
    type: z.enum(['person', 'organization', 'location']),
    confidence: z.number(),
  })),
  summary: z.string().max(500),
  actionRequired: z.boolean(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});

const analyzer = new Agent({
  outputType: AnalysisSchema,
  instructions: 'Analyze customer feedback thoroughly',
});
```

## Descriptions in Schemas

Help LLM understand what each field should contain:

```typescript
const schema = z.object({
  productName: z.string().describe('The exact product name mentioned by the customer'),
  issue: z.string().describe('Brief description of the problem in 1-2 sentences'),
  severity: z.enum(['low', 'medium', 'high', 'critical'])
    .describe('How urgent this issue is based on customer impact'),
  nextSteps: z.array(z.string())
    .describe('Ordered list of actions to resolve this issue'),
});
```

## Combining with Tools

```typescript
const agent = new Agent({
  tools: [searchProducts, checkInventory],
  outputType: z.object({
    recommendedProducts: z.array(z.object({
      sku: z.string(),
      reason: z.string(),
    })),
    totalEstimatedCost: z.number(),
  }),
  instructions: 'Search for products and recommend the best options',
});

// Agent can use tools AND must return structured data
```

## Optional Fields

```typescript
const schema = z.object({
  required: z.string(),
  optional: z.string().optional(),
  withDefault: z.number().default(0),
  nullable: z.string().nullable(),
});
```

## Refinements and Validation

```typescript
const schema = z.object({
  email: z.string().email(),
  age: z.number().int().min(0).max(120),
  phone: z.string().regex(/^\d{3}-\d{3}-\d{4}$/),
  tags: z.array(z.string()).min(1).max(5),
});
```

## Union Types

```typescript
const ResponseSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('success'),
    data: z.object({ result: z.string() }),
  }),
  z.object({
    type: z.literal('error'),
    error: z.string(),
  }),
  z.object({
    type: z.literal('needs_info'),
    questions: z.array(z.string()),
  }),
]);
```

## Best Practices

**Clear field names**: `customerEmail` not `ce`
**Add descriptions**: Help LLM understand intent
**Constrain types**: Use enums, min/max, regex where appropriate
**Keep schemas flat**: Avoid deep nesting (3 levels max)
**Test schema**: Ensure LLM can reliably generate valid outputs
