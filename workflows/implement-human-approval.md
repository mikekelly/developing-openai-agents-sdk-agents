# Implement Human Approval

Add human-in-the-loop approval for sensitive operations.

<required_reading>
- [references/tools.md](../references/tools.md) - needsApproval configuration
</required_reading>

## Steps

### 1. Mark Tool as Requiring Approval

```typescript
import { tool } from '@openai/agents';
import { z } from 'zod';

const sensitiveTool = tool({
  name: 'delete_account',
  description: 'Permanently delete user account',
  needsApproval: true,  // Always require approval
  parameters: z.object({
    userId: z.string(),
  }),
  execute: async ({ userId }) => {
    await deleteAccount(userId);
    return 'Account deleted';
  },
});
```

### 2. Conditional Approval

```typescript
const refundTool = tool({
  name: 'process_refund',
  needsApproval: async (args, context) => {
    return args.amount > 1000;  // Approve if >$1000
  },
  parameters: z.object({
    amount: z.number(),
    orderId: z.string(),
  }),
  execute: async ({ amount, orderId }) => {
    await processRefund(orderId, amount);
    return `Refunded $${amount}`;
  },
});
```

### 3. Handle Interruptions

```typescript
let result = await run(agent, input);

while (result.interruptions?.length) {
  for (const interruption of result.interruptions) {
    const { toolCall } = interruption;

    console.log(`Approval needed:`);
    console.log(`Tool: ${toolCall.name}`);
    console.log(`Args: ${JSON.stringify(toolCall.args)}`);

    // Get user approval (CLI, UI, etc.)
    const approved = await getUserApproval(toolCall);

    if (approved) {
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

## Complete Example

```typescript
import { Agent, run, tool } from '@openai/agents';
import { z } from 'zod';
import * as readline from 'readline/promises';

// Tool with approval
const deleteTool = tool({
  name: 'delete_order',
  description: 'Delete an order',
  needsApproval: true,
  parameters: z.object({
    orderId: z.string(),
  }),
  execute: async ({ orderId }) => {
    await db.deleteOrder(orderId);
    return `Order ${orderId} deleted`;
  },
});

// Agent
const agent = new Agent({
  name: 'Support',
  instructions: 'Help with orders',
  tools: [deleteTool],
});

// CLI approval handler
async function getUserApproval(toolCall: any): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const answer = await rl.question(
    `Approve ${toolCall.name}(${JSON.stringify(toolCall.args)})? (y/n): `
  );

  rl.close();
  return answer.toLowerCase() === 'y';
}

// Execution with approval loop
async function runWithApproval() {
  let result = await run(agent, 'Delete order ORD-123');

  while (result.interruptions?.length) {
    for (const interruption of result.interruptions) {
      if (await getUserApproval(interruption.toolCall)) {
        result.state.approve(interruption);
      } else {
        result.state.reject(interruption, 'User declined');
      }
    }
    result = await run(agent, result.state);
  }

  console.log(result.finalOutput);
}
```

## UI Integration

```typescript
// React example
function ApprovalUI({ interruptions, onDecision }) {
  return (
    <div>
      {interruptions.map(int => (
        <div key={int.id}>
          <h3>Approval Required</h3>
          <p>Tool: {int.toolCall.name}</p>
          <pre>{JSON.stringify(int.toolCall.args, null, 2)}</pre>
          <button onClick={() => onDecision(int, true)}>Approve</button>
          <button onClick={() => onDecision(int, false)}>Reject</button>
        </div>
      ))}
    </div>
  );
}
```

## Verification

- ✓ Tool requiring approval creates interruption
- ✓ Agent waits for approval before executing
- ✓ Approval allows execution to continue
- ✓ Rejection prevents tool execution
- ✓ Agent handles rejection gracefully
