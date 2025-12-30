# RunContext and Dependency Injection

## What is RunContext?

RunContext is the dependency injection mechanism. It passes runtime data to agents, tools, and guardrails without global state.

```typescript
interface RunContext<TContext = any> {
  context: TContext;  // Your custom data
  // ... internal SDK state
}
```

## Defining Context Type

```typescript
interface UserContext {
  userId: string;
  db: Database;
  permissions: string[];
  apiClients: {
    stripe: Stripe;
    sendgrid: SendGrid;
  };
}

// Type-safe agent
const agent = new Agent<UserContext>({
  name: 'Assistant',
  instructions: (ctx: RunContext<UserContext>) => {
    return `User ID: ${ctx.context.userId}`;
  },
  tools: [myTool],
});

// Type-safe tool
const myTool = tool({
  name: 'get_data',
  parameters: z.object({}),
  execute: async (args, ctx?: RunContext<UserContext>) => {
    const data = await ctx.context.db.query(...);
    return data;
  },
});

// Provide context at runtime
await run(agent, input, {
  context: {
    userId: '123',
    db: database,
    permissions: ['read', 'write'],
    apiClients: { stripe, sendgrid },
  },
});
```

## Common Context Patterns

**Database connections**:
```typescript
context: { db: await createDbConnection() }
```

**User identity**:
```typescript
context: { userId, sessionId, roles }
```

**API clients**:
```typescript
context: { stripe, twillio, aws }
```

**Configuration**:
```typescript
context: { env: 'production', features: enabledFeatures }
```

**Request metadata**:
```typescript
context: { requestId, ip, userAgent }
```

## Dynamic Instructions with Context

```typescript
function buildInstructions(ctx: RunContext<UserContext>) {
  const { userId, permissions, tier } = ctx.context;

  let prompt = `You are assisting user ${userId}.\n`;

  if (tier === 'premium') {
    prompt += 'Offer priority support and advanced features.\n';
  }

  if (permissions.includes('admin')) {
    prompt += 'User is an admin - you can access admin tools.\n';
  }

  return prompt;
}

const agent = new Agent({
  instructions: buildInstructions,
});
```

## Context in Tools

```typescript
const createOrder = tool({
  name: 'create_order',
  parameters: z.object({
    items: z.array(z.string()),
    total: z.number(),
  }),
  execute: async ({ items, total }, ctx?: RunContext<UserContext>) => {
    if (!ctx) {
      return 'Error: No user context';
    }

    const order = await ctx.context.db.orders.create({
      userId: ctx.context.userId,
      items,
      total,
    });

    return `Order ${order.id} created`;
  },
});
```

## Context in Guardrails

```typescript
const permissionGuardrail: InputGuardrail<UserContext> = {
  name: 'Permission Check',
  execute: async ({ input, context }) => {
    const requiredPermission = extractRequiredPermission(input);
    const hasPermission = context.permissions.includes(requiredPermission);

    return {
      outputInfo: { required: requiredPermission, hasIt: hasPermission },
      tripwireTriggered: !hasPermission,
    };
  },
};
```

## Best Practices

**Keep context focused**: Only include what tools/instructions need
```typescript
// Good
context: { userId, db, permissions }

// Bad: kitchen sink
context: { ...everything }
```

**Don't mutate context**: Treat as read-only
```typescript
// Bad
execute: async (args, ctx) => {
  ctx.context.tempVar = 'mutation';  // Don't do this
}

// Good: return data instead
execute: async (args, ctx) => {
  const result = compute();
  return result;  // Return, don't mutate
}
```

**Type safety**: Always type your context
```typescript
// Good
const agent = new Agent<UserContext>({ ... });

// Avoid
const agent = new Agent<any>({ ... });
```
