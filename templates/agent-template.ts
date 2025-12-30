/**
 * OpenAI Agents SDK - Complete Agent Template
 *
 * This template shows all common patterns for building agents.
 * Remove sections you don't need.
 */

import { Agent, run, tool, InputGuardrail, OutputGuardrail, RunContext } from '@openai/agents';
import { z } from 'zod';

// =============================================================================
// 1. DEFINE CONTEXT TYPE
// =============================================================================

interface AppContext {
  userId: string;
  db: Database;
  apiClients: {
    stripe: Stripe;
    sendgrid: SendGrid;
  };
  permissions: string[];
}

// =============================================================================
// 2. DEFINE TOOLS
// =============================================================================

const exampleTool = tool({
  name: 'example_tool',
  description: `Brief description of what this tool does.
Use when [conditions].
Returns: [what it returns].`,

  parameters: z.object({
    param1: z.string()
      .min(1)
      .describe('Description of param1'),

    param2: z.number()
      .optional()
      .describe('Description of param2'),
  }),

  execute: async ({ param1, param2 }, ctx?: RunContext<AppContext>) => {
    if (!ctx) {
      return 'Error: No context available';
    }

    try {
      // Your logic here
      const result = await performAction(param1, param2);

      return result;  // Return string or object
    } catch (error) {
      // Return errors, don't throw
      return `Error: ${error.message}`;
    }
  },
});

// Tool with approval
const sensitiveToolWithApproval = tool({
  name: 'sensitive_action',
  description: 'Performs sensitive action',
  needsApproval: true,  // or async function for conditional

  parameters: z.object({
    id: z.string(),
  }),

  execute: async ({ id }, ctx?: RunContext<AppContext>) => {
    await performSensitiveAction(id);
    return 'Action completed';
  },
});

// =============================================================================
// 3. DEFINE GUARDRAILS (Optional)
// =============================================================================

const inputGuardrail: InputGuardrail<AppContext> = {
  name: 'Input Validator',
  runInParallel: true,  // or false for sequential

  execute: async ({ input, context }) => {
    const isValid = await validateInput(input);

    return {
      outputInfo: { valid: isValid },  // Optional metadata
      tripwireTriggered: !isValid,     // true = halt execution
    };
  },
};

const outputGuardrail: OutputGuardrail<AppContext> = {
  name: 'Output Validator',

  execute: async ({ output, context }) => {
    const isSafe = await validateOutput(output);

    return {
      outputInfo: { safe: isSafe },
      tripwireTriggered: !isSafe,
    };
  },
};

// =============================================================================
// 4. DEFINE OUTPUT SCHEMA (Optional)
// =============================================================================

const OutputSchema = z.object({
  status: z.enum(['success', 'failure', 'pending']),
  message: z.string(),
  data: z.object({
    field1: z.string(),
    field2: z.number(),
  }).optional(),
});

// =============================================================================
// 5. CREATE AGENT
// =============================================================================

const myAgent = new Agent<AppContext>({
  name: 'My Agent',

  // Static instructions
  instructions: `You are a [ROLE] for [COMPANY/PRODUCT].

Your capabilities:
- [Capability 1]
- [Capability 2]

Your constraints:
- You cannot [constraint 1]
- You cannot [constraint 2]

Your tone: [professional/friendly/concise]
Output format: [how to structure responses]`,

  // Or dynamic instructions
  // instructions: (ctx: RunContext<AppContext>) => {
  //   return `You are assisting user ${ctx.context.userId}...`;
  // },

  model: 'gpt-4.1',  // or 'gpt-4.1-mini', 'gpt-5.2'

  modelSettings: {
    temperature: 0.7,     // 0-2, controls randomness
    maxTokens: 1000,      // Limit response length
    parallelToolCalls: true,  // Allow parallel tool execution
  },

  tools: [exampleTool, sensitiveToolWithApproval],

  // For structured output (optional)
  // outputType: OutputSchema,

  // For guardrails (optional)
  // inputGuardrails: [inputGuardrail],
  // outputGuardrails: [outputGuardrail],

  // For handoffs (optional)
  // handoffs: [specialistAgent1, specialistAgent2],
});

// =============================================================================
// 6. RUN AGENT
// =============================================================================

async function runExample() {
  const result = await run(
    myAgent,
    'User input here',
    {
      context: {
        userId: 'user-123',
        db: database,
        apiClients: { stripe, sendgrid },
        permissions: ['read', 'write'],
      },
    }
  );

  console.log(result.finalOutput);
}

// =============================================================================
// 7. RUN WITH STREAMING (Optional)
// =============================================================================

async function runWithStreaming() {
  const stream = await run(
    myAgent,
    'User input here',
    {
      stream: true,
      context: { /* ... */ },
    }
  );

  for await (const event of stream) {
    if (event.type === 'text') {
      process.stdout.write(event.data);
    }
  }
}

// =============================================================================
// 8. RUN WITH APPROVAL HANDLING (Optional)
// =============================================================================

async function runWithApproval() {
  let result = await run(myAgent, 'User input');

  // Handle approval interruptions
  while (result.interruptions?.length) {
    for (const interruption of result.interruptions) {
      const { toolCall } = interruption;

      console.log(`Approval needed:`);
      console.log(`Tool: ${toolCall.name}`);
      console.log(`Args: ${JSON.stringify(toolCall.args)}`);

      const approved = await getUserApproval(toolCall);

      if (approved) {
        result.state.approve(interruption);
      } else {
        result.state.reject(interruption, 'User declined');
      }
    }

    result = await run(myAgent, result.state);
  }

  console.log(result.finalOutput);
}

// =============================================================================
// 9. MULTI-AGENT PATTERNS
// =============================================================================

// Manager Pattern (agents as tools)
const managerAgent = new Agent({
  name: 'Manager',
  instructions: 'Coordinate specialists to complete tasks',
  tools: [
    myAgent.asTool({
      toolName: 'ask_specialist',
      toolDescription: 'Consult the specialist',
    }),
  ],
});

// Handoff Pattern (triage/routing)
const triageAgent = new Agent({
  name: 'Triage',
  instructions: 'Route to appropriate specialist',
  handoffs: [myAgent, /* other specialists */],
});

// Code-Driven Pattern (explicit orchestration)
async function codeDrivenOrchestration() {
  const step1 = await run(myAgent, 'Input for step 1');
  const step2 = await run(anotherAgent, step1.finalOutput);
  return step2.finalOutput;
}
