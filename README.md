# Developing OpenAI Agents SDK Agents

Comprehensive skill for building production-ready agentic AI applications with the OpenAI Agents SDK.

## Skill Structure

```
developing-openai-agents-sdk-agents/
├── SKILL.md                           # Router with essential principles
├── README.md                          # This file
├── workflows/                         # Step-by-step implementation guides
│   ├── build-new-agent.md            # Create agent from scratch
│   ├── add-tool.md                   # Add functions to agents
│   ├── implement-handoff.md          # Set up agent delegation
│   ├── add-guardrails.md             # Add validation
│   ├── add-structured-output.md      # Type-safe responses
│   ├── implement-human-approval.md   # HITL workflows
│   ├── choose-orchestration.md       # Pick the right pattern
│   ├── debug-agent.md                # Fix misbehavior
│   ├── review-agent-code.md          # Code quality review
│   ├── optimize-agent.md             # Performance tuning
│   ├── enable-tracing.md             # Set up observability
│   └── integrate-mcp.md              # MCP server integration
├── references/                        # Domain knowledge
│   ├── architecture.md               # SDK design philosophy
│   ├── agents.md                     # Agent configuration
│   ├── tools.md                      # Tool patterns and best practices
│   ├── handoffs.md                   # Delegation mechanics
│   ├── guardrails.md                 # Validation strategies
│   ├── orchestration.md              # Multi-agent patterns
│   ├── context.md                    # RunContext and DI
│   ├── structured-output.md          # Typed responses with Zod
│   ├── tracing.md                    # Observability
│   ├── model-configuration.md        # Model settings
│   ├── anti-patterns.md              # Common mistakes
│   └── testing-strategies.md         # How to test agents
└── templates/
    └── agent-template.ts             # Complete code template

```

## When to Use This Skill

Invoke this skill when:
- Creating new agents
- Defining tools for agents
- Implementing handoffs between agents
- Adding guardrails (validation)
- Debugging agent behavior
- Reviewing agent code
- Implementing human approval workflows
- Setting up multi-agent orchestration
- Optimizing agent performance
- Adding tracing/observability

## Key Features

**Workflow-Driven**: Each workflow has required reading, clear steps, examples, and verification criteria.

**Comprehensive References**: Deep domain knowledge covering architecture, patterns, and best practices.

**Anti-Pattern Guidance**: Learn what NOT to do and why.

**Testing Strategies**: How to test agentic systems effectively.

**Complete Template**: Production-ready code template showing all patterns.

## Skill Philosophy

This skill teaches you to:
1. Start simple and add complexity only when needed
2. Test with real LLMs, not mocks
3. Make instructions specific and actionable
4. Use tools for actions, not static data
5. Return errors explicitly (don't throw)
6. Enable tracing to understand agent behavior

## Quick Start

1. Read [SKILL.md](SKILL.md) for essential principles
2. Choose your workflow based on what you want to do
3. Follow the workflow steps
4. Reference domain knowledge as needed
5. Use [templates/agent-template.ts](templates/agent-template.ts) for code scaffolding

## Comparison to Existing Skill

This skill (`developing-openai-agents-sdk-agents`) is **workflow-oriented** for building and debugging agents.

The existing `openai-agent-sdk-skill` is a **quick reference guide** for API usage.

Use this skill when actively developing. Use the other for quick lookups.
