# Model Configuration

## Available Models

- **gpt-4.1**: Default, balanced capability/cost
- **gpt-4.1-mini**: Cheaper, faster, simpler tasks
- **gpt-5.2**: Most capable, reasoning controls
- **o4**: Extended reasoning

## Model Settings

```typescript
const agent = new Agent({
  model: 'gpt-4.1',
  modelSettings: {
    temperature: 0.7,        // Randomness (0-2)
    topP: 0.9,              // Nucleus sampling
    maxTokens: 1000,        // Output length limit
    frequencyPenalty: 0.5,  // Reduce repetition
    presencePenalty: 0.5,   // Encourage topic diversity
    parallelToolCalls: true, // Allow simultaneous tools
    toolChoice: 'auto',     // 'auto' | 'required' | 'none'

    // GPT-5 specific
    reasoning: { effort: 'medium' },  // 'low' | 'medium' | 'high'
    text: { verbosity: 'medium' },    // Response length
  },
});
```

## Temperature Guide

- **0.0-0.3**: Deterministic (data extraction, classification)
- **0.4-0.7**: Balanced (support, tutoring)
- **0.8-1.2**: Creative (writing, ideation)

## Tool Choice

- **'auto'**: LLM decides when to use tools
- **'required'**: Must call at least one tool
- **'none'**: Don't use tools (text response only)
- **toolName**: Force specific tool

## Parallel Tool Calls

```typescript
parallelToolCalls: true  // Agent can call multiple tools simultaneously
```

**When to enable**: Tools are independent
**When to disable**: Tools must run sequentially

## API Selection

```typescript
import { setOpenAIAPI } from '@openai/agents';

setOpenAIAPI('responses');  // Default, stateful, agentic
setOpenAIAPI('chat_completions');  // Stateless, traditional
```

## Default Model

```bash
# Environment variable
export OPENAI_DEFAULT_MODEL=gpt-5.2
```

```typescript
// All agents use gpt-5.2 unless overridden
const agent = new Agent({...});  // Uses gpt-5.2
```
