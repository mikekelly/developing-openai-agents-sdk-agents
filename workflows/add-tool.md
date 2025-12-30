# Add Tool to Agent

Add a function (tool) that an agent can call.

<required_reading>
- [references/tools.md](../references/tools.md) - Tool patterns and best practices
- [references/context.md](../references/context.md) - For context access
- [references/anti-patterns.md](../references/anti-patterns.md) - What to avoid
</required_reading>

## Steps

### 1. Determine Tool Purpose

**Ask**:
- What action does this tool perform?
- What data does it retrieve?
- Is this an action (side effect) or query (read-only)?
- Could this be static data in instructions instead?

**Rule**: Only create a tool if it performs dynamic actions or retrieves changing data.

### 2. Design Tool Interface

```typescript
import { tool } from '@openai/agents';
import { z } from 'zod';

const myTool = tool({
  name: 'tool_name',           // snake_case identifier
  description: '',             // When and how to use this tool
  parameters: z.object({}),    // Zod schema
  execute: async (args) => {}, // Implementation
});
```

### 3. Write Tool Description

The description guides the LLM on **when** to use this tool:

```typescript
// Weak
description: 'Gets user data'

// Strong
description: `Retrieve user profile information including name, email, and account tier.
Use when customer asks about their account details.
Returns: name, email, tier, memberSince.
Requires: user must be authenticated (checked via context).`
```

**Include**:
- What the tool does
- When to use it
- What it returns
- Any prerequisites

### 4. Define Parameters

```typescript
parameters: z.object({
  param1: z.string()
    .min(3)
    .describe('Clear description of what this parameter is'),

  param2: z.number()
    .int()
    .positive()
    .optional()
    .describe('Another parameter with constraints'),

  param3: z.enum(['option1', 'option2', 'option3'])
    .describe('Limited choices'),
})
```

**Best practices**:
- Add `.describe()` to every parameter
- Use enums for limited options
- Add validation (min, max, regex, etc.)
- Make optional parameters actually optional

### 5. Implement Execution Logic

**For queries (read-only)**:
```typescript
execute: async ({ param1, param2 }, ctx) => {
  const data = await ctx.context.db.query(...);

  if (!data) {
    return `Error: No data found for ${param1}`;  // Return error string
  }

  return data;  // Return string or object
}
```

**For actions (side effects)**:
```typescript
execute: async ({ param1 }, ctx) => {
  try {
    const result = await ctx.context.api.performAction(param1);
    return `Success: Action completed. Result: ${result}`;
  } catch (error) {
    return `Error: ${error.message}`;  // Return error, don't throw
  }
}
```

### 6. Handle Errors Gracefully

**✓ Return error strings**:
```typescript
if (!order) {
  return `Error: Order ${orderId} not found. Please verify the order ID.`;
}
```

**✗ Don't throw exceptions**:
```typescript
if (!order) {
  throw new Error('Not found');  // Breaks agent execution
}
```

### 7. Add to Agent

```typescript
import { Agent } from '@openai/agents';

const agent = new Agent({
  name: 'My Agent',
  instructions: 'Use available tools to help the user',
  tools: [myTool, otherTool],  // Add tool here
});
```

### 8. Test Tool Independently

```typescript
// Test tool execution directly
const result = await myTool.execute(
  { param1: 'test', param2: 123 },
  mockContext
);

expect(result).toBeDefined();
```

### 9. Test Tool in Agent

```typescript
import { run } from '@openai/agents';

const result = await run(agent, 'Use myTool with param1 = test');

// Verify tool was called
// Verify agent used result correctly
```

## Complete Example

```typescript
import { tool } from '@openai/agents';
import { z } from 'zod';
import type { RunContext } from '@openai/agents';

interface MyContext {
  userId: string;
  db: Database;
}

const searchProducts = tool({
  name: 'search_products',

  description: `Search the product catalog by name, category, or features.
Use when customer asks about products or needs recommendations.
Returns: Array of products with SKU, name, price, and availability.
Use get_product_details tool if customer wants detailed info about a specific SKU.`,

  parameters: z.object({
    query: z.string()
      .min(2)
      .describe('Search terms: product name, category, or features'),

    maxResults: z.number()
      .int()
      .min(1)
      .max(20)
      .default(5)
      .describe('Maximum number of results to return'),

    inStock: z.boolean()
      .optional()
      .describe('If true, only return products currently in stock'),
  }),

  execute: async ({ query, maxResults, inStock }, ctx?: RunContext<MyContext>) => {
    if (!ctx) {
      return 'Error: No context available';
    }

    try {
      const results = await ctx.context.db.searchProducts({
        query,
        limit: maxResults,
        inStock,
      });

      if (results.length === 0) {
        return `No products found for "${query}". Try different search terms or browse our categories.`;
      }

      return results.map(p => ({
        sku: p.sku,
        name: p.name,
        price: p.price,
        inStock: p.inventory > 0,
      }));
    } catch (error) {
      return `Error searching products: ${error.message}. Please try again.`;
    }
  },
});

// Add to agent
const agent = new Agent<MyContext>({
  name: 'Product Assistant',
  instructions: 'Help customers find and learn about products',
  tools: [searchProducts],
});
```

## Tool Patterns

### Action Tool (Destructive)

Requires approval:

```typescript
const deleteOrder = tool({
  name: 'delete_order',
  description: 'Permanently delete an order. Use only when customer explicitly requests deletion.',
  needsApproval: true,  // Require human approval
  parameters: z.object({
    orderId: z.string(),
  }),
  execute: async ({ orderId }, ctx) => {
    await ctx.context.db.deleteOrder(orderId);
    return `Order ${orderId} has been deleted`;
  },
});
```

### Conditional Approval

```typescript
const refundTool = tool({
  name: 'process_refund',
  description: 'Issue a refund to customer',
  needsApproval: async (args) => args.amount > 1000,  // Approve if >$1000
  parameters: z.object({
    orderId: z.string(),
    amount: z.number(),
  }),
  execute: async ({ orderId, amount }, ctx) => {
    await ctx.context.stripe.refund(orderId, amount);
    return `Refunded $${amount} for order ${orderId}`;
  },
});
```

### Validation Tool

Checks before other actions:

```typescript
const checkEligibility = tool({
  name: 'check_refund_eligibility',
  description: 'Verify if order can be refunded per our 30-day policy',
  parameters: z.object({
    orderId: z.string(),
  }),
  execute: async ({ orderId }, ctx) => {
    const order = await ctx.context.db.getOrder(orderId);
    const age = Date.now() - order.purchaseDate;

    if (age > 30 * 24 * 60 * 60 * 1000) {
      return 'Not eligible: Order is older than 30 days';
    }

    return 'Eligible: Order can be refunded. Use process_refund tool to proceed.';
  },
});
```

## Verification

**Test cases**:
1. ✓ Tool executes with valid parameters
2. ✓ Tool handles missing/invalid parameters
3. ✓ Tool returns error string (not exception) on failure
4. ✓ Agent calls tool when appropriate
5. ✓ Agent doesn't call tool when inappropriate
6. ✓ Tool description is clear and guides LLM correctly

## Common Issues

**Issue**: Agent never calls tool
**Fix**: Improve description, make it clear when to use

**Issue**: Agent calls wrong tool
**Fix**: Make tool descriptions more distinct

**Issue**: Tool fails silently
**Fix**: Return explicit error strings

**Issue**: Agent calls tool repeatedly
**Fix**: Tool should return complete information, not partial data
