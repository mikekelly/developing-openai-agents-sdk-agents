# Tools: Function Calling for Agents

## Tool Definition

Tools are functions that agents can call during execution. They extend agent capabilities beyond text generation.

```typescript
import { tool } from '@openai/agents';
import { z } from 'zod';

const myTool = tool({
  name: 'tool_name',                    // Required: snake_case identifier
  description: 'What this tool does',   // Required: guides LLM when to use it
  parameters: z.object({                // Required: Zod schema
    param1: z.string().describe('Purpose of param1'),
    param2: z.number().optional(),
  }),
  execute: async (args, runContext?) => {  // Required: implementation
    return 'result string or object';
  },
});
```

## Parameter Schemas

Use Zod to define type-safe parameters:

```typescript
const searchTool = tool({
  name: 'search_knowledge_base',
  description: 'Search our knowledge base for articles',
  parameters: z.object({
    query: z.string()
      .min(3)
      .describe('Search query, minimum 3 characters'),

    category: z.enum(['billing', 'technical', 'account'])
      .optional()
      .describe('Limit search to specific category'),

    maxResults: z.number()
      .int()
      .min(1)
      .max(10)
      .default(5)
      .describe('Maximum number of results to return'),
  }),
  execute: async ({ query, category, maxResults }) => {
    // args are type-safe: TypeScript knows their types
    const results = await searchKB(query, category, maxResults);
    return results;
  },
});
```

### Parameter Best Practices

**Use descriptions liberally**: The LLM reads these to understand when and how to use parameters.

```typescript
// Weak
parameters: z.object({
  id: z.string(),
})

// Strong
parameters: z.object({
  id: z.string().describe('Unique order ID in format ORD-XXXXXX'),
})
```

**Set appropriate constraints**:
```typescript
parameters: z.object({
  amount: z.number()
    .positive()
    .max(10000)
    .describe('Refund amount in USD, maximum $10,000'),

  email: z.string()
    .email()
    .describe('Customer email address for refund notification'),
})
```

**Use enums for limited choices**:
```typescript
status: z.enum(['pending', 'approved', 'rejected'])
  .describe('New status for the request')
```

## Tool Descriptions

The description tells the LLM **when** to use the tool and **what** it does:

```typescript
// Weak: describes implementation
description: 'Queries the database for order records'

// Strong: describes purpose and usage
description: 'Retrieve order details including status, items, and shipping info. Use when customer asks about a specific order. Requires order ID.'
```

**Include**:
- What the tool does (user-facing purpose)
- When to use it (triggers)
- What it returns (helps LLM interpret results)
- Any prerequisites or constraints

```typescript
description: `Check current inventory levels for a product SKU.
Use when customer asks about product availability or stock.
Returns quantity available and expected restock date if out of stock.
Only works for SKUs in our catalog - use search_products first if you need to find a SKU.`
```

## Tool Execution

### Return Values

Tools can return strings or objects:

```typescript
// String return (simple)
execute: async ({ city }) => {
  return `Weather in ${city}: sunny, 72°F`;
}

// Object return (structured data)
execute: async ({ orderId }) => {
  return {
    orderId,
    status: 'shipped',
    trackingNumber: '1Z999AA10123456784',
    estimatedDelivery: '2024-03-15',
  };
}
```

**Objects are automatically stringified** before being sent to the LLM. The LLM can parse and interpret structured data.

### Error Handling

**Return error strings** instead of throwing exceptions:

```typescript
// Good: LLM can see and respond to errors
execute: async ({ orderId }) => {
  const order = await db.findOrder(orderId);
  if (!order) {
    return `Error: Order ${orderId} not found. Please verify the order ID.`;
  }
  return order;
}

// Bad: exception breaks execution
execute: async ({ orderId }) => {
  const order = await db.findOrder(orderId);
  if (!order) {
    throw new Error('Order not found');  // Agent can't handle this gracefully
  }
  return order;
}
```

**Why**: When you return error strings, the LLM sees them and can:
- Apologize to the user
- Ask for corrected input
- Try alternative approaches
- Escalate appropriately

### Context Access

Tools receive `RunContext` as the second parameter:

```typescript
interface UserContext {
  userId: string;
  db: Database;
  permissions: string[];
}

const tool = tool({
  name: 'get_user_orders',
  parameters: z.object({}),
  execute: async (args, runContext?: RunContext<UserContext>) => {
    if (!runContext) {
      return 'Error: No user context available';
    }

    const { userId, db } = runContext.context;
    const orders = await db.query('SELECT * FROM orders WHERE user_id = ?', [userId]);
    return orders;
  },
});

// Provide context when running
await run(agent, input, {
  context: { userId: '123', db: database, permissions: ['read'] },
});
```

**Use context for**:
- Database connections
- User identification
- API clients
- Configuration
- Permissions/authorization

## Human-in-the-Loop Tools

Tools can require approval before execution:

```typescript
const refundTool = tool({
  name: 'process_refund',
  description: 'Issue a refund to the customer',
  needsApproval: true,  // Always require approval
  parameters: z.object({
    orderId: z.string(),
    amount: z.number(),
    reason: z.string(),
  }),
  execute: async ({ orderId, amount, reason }) => {
    // This only runs after approval
    await issueRefund(orderId, amount, reason);
    return `Refund of $${amount} processed for order ${orderId}`;
  },
});
```

### Conditional Approval

```typescript
const paymentTool = tool({
  name: 'send_payment',
  needsApproval: async (args, context) => {
    // Require approval for payments over $1000
    return args.amount > 1000;
  },
  parameters: z.object({
    amount: z.number(),
    recipient: z.string(),
  }),
  execute: async ({ amount, recipient }) => {
    await sendPayment(recipient, amount);
    return `Sent $${amount} to ${recipient}`;
  },
});
```

### Handling Approvals

```typescript
let result = await run(agent, input);

while (result.interruptions?.length) {
  for (const interruption of result.interruptions) {
    const { toolCall } = interruption;
    console.log(`Approve? ${toolCall.name}(${JSON.stringify(toolCall.args)})`);

    if (await getUserApproval(toolCall)) {
      result.state.approve(interruption);
    } else {
      result.state.reject(interruption, 'User declined the action');
    }
  }

  // Resume execution
  result = await run(agent, result.state);
}

console.log(result.finalOutput);
```

## Tool Design Patterns

### Pattern: Action Tools

Tools that perform side effects (database writes, API calls, file operations):

```typescript
const createTicket = tool({
  name: 'create_support_ticket',
  description: 'Create a new support ticket when issue cannot be resolved immediately',
  parameters: z.object({
    title: z.string(),
    description: z.string(),
    priority: z.enum(['low', 'medium', 'high']),
  }),
  execute: async ({ title, description, priority }, ctx) => {
    const ticket = await ctx.context.ticketSystem.create({
      title,
      description,
      priority,
      userId: ctx.context.userId,
    });
    return `Ticket #${ticket.id} created. You'll receive updates via email.`;
  },
});
```

### Pattern: Data Retrieval Tools

Tools that fetch information:

```typescript
const getUserProfile = tool({
  name: 'get_user_profile',
  description: 'Retrieve user account information and preferences',
  parameters: z.object({}),  // No parameters needed - uses context
  execute: async (args, ctx) => {
    const profile = await ctx.context.db.users.findById(ctx.context.userId);
    return {
      name: profile.name,
      email: profile.email,
      tier: profile.tier,
      memberSince: profile.createdAt,
    };
  },
});
```

### Pattern: Search Tools

Tools for finding information:

```typescript
const searchProducts = tool({
  name: 'search_products',
  description: 'Search product catalog. Use for broad queries or when customer doesn\'t know exact product name.',
  parameters: z.object({
    query: z.string().describe('Search terms (product name, category, features)'),
    limit: z.number().default(5).describe('Maximum results'),
  }),
  execute: async ({ query, limit }) => {
    const results = await productSearch(query, limit);
    return results.map(p => ({
      sku: p.sku,
      name: p.name,
      price: p.price,
      inStock: p.inventory > 0,
    }));
  },
});
```

### Pattern: Validation Tools

Tools that check preconditions:

```typescript
const checkEligibility = tool({
  name: 'check_refund_eligibility',
  description: 'Verify if an order is eligible for refund based on our policy',
  parameters: z.object({
    orderId: z.string(),
  }),
  execute: async ({ orderId }) => {
    const order = await getOrder(orderId);
    const daysSincePurchase = (Date.now() - order.purchaseDate) / (1000 * 60 * 60 * 24);

    if (daysSincePurchase > 30) {
      return 'Not eligible: Order is older than 30 days. Refund window has closed.';
    }

    if (order.status === 'refunded') {
      return 'Not eligible: Order has already been refunded.';
    }

    return 'Eligible: Order can be refunded. Use process_refund tool to proceed.';
  },
});
```

## Anti-Patterns

### ❌ Tools for Static Data

Don't create tools to return information that doesn't change:

```typescript
// Bad: static data as tool
const getRefundPolicy = tool({
  name: 'get_refund_policy',
  parameters: z.object({}),
  execute: async () => 'We offer 30-day refunds on unused items.',
});

// Good: include in instructions
const agent = new Agent({
  instructions: `Our refund policy: 30-day refunds on unused items.`,
});
```

**Why**: Tool calls add latency and cost. Put reference data in instructions where the LLM can access it immediately.

### ❌ Overly Generic Tools

```typescript
// Bad: too generic, unclear when to use
const databaseQuery = tool({
  name: 'query_database',
  description: 'Run a SQL query',
  parameters: z.object({
    query: z.string(),
  }),
  execute: async ({ query }) => db.run(query),
});

// Good: specific, clear purpose
const getOrderDetails = tool({
  name: 'get_order_details',
  description: 'Retrieve complete information for a specific order',
  parameters: z.object({
    orderId: z.string(),
  }),
  execute: async ({ orderId }) => db.getOrder(orderId),
});
```

### ❌ Tools that Return Too Much Data

```typescript
// Bad: returns entire database dump
execute: async () => {
  return await db.getAllOrders(); // Could be thousands of records
}

// Good: paginated, filtered
execute: async ({ userId, limit = 10, offset = 0 }) => {
  return await db.getOrders(userId, limit, offset);
}
```

**Why**: Large tool outputs consume tokens and confuse the LLM. Return only what's needed for the current task.
