# Review Agent Code

Review existing agent implementation for quality and best practices.

<required_reading>
- [references/anti-patterns.md](../references/anti-patterns.md) - What to look for
- [references/testing-strategies.md](../references/testing-strategies.md) - Test coverage
</required_reading>

## Review Checklist

### Agent Configuration

**Instructions**:
- [ ] Clear role and capabilities defined
- [ ] Constraints explicitly stated
- [ ] Tone/style guidance provided
- [ ] Not vague ("be helpful")
- [ ] Specific enough to guide behavior

**Model Selection**:
- [ ] Appropriate model for task complexity
- [ ] Temperature set appropriately for task type
- [ ] Model settings justified (not just defaults)

**Tools**:
- [ ] Each tool has clear, distinct purpose
- [ ] No overlapping/redundant tools
- [ ] Tool count reasonable (<10 per agent)
- [ ] No "god agent" with 50+ tools

### Tool Quality

**For each tool**:
- [ ] Name is descriptive (snake_case)
- [ ] Description explains WHEN to use it
- [ ] Parameters have `.describe()` annotations
- [ ] Parameters have appropriate validation
- [ ] Returns errors as strings (not exceptions)
- [ ] Returns complete information (not partial)
- [ ] Handles errors gracefully
- [ ] Not just wrapping static data

**Sensitive tools**:
- [ ] Destructive actions have `needsApproval: true`
- [ ] Financial operations require approval
- [ ] Approval conditions are appropriate

### Orchestration

**If multi-agent**:
- [ ] Pattern choice is justified (handoff vs manager vs code)
- [ ] No circular handoffs
- [ ] Hierarchy depth ≤3 levels
- [ ] Clear terminal agents
- [ ] Handoff descriptions are distinct

### Guardrails

**If guardrails present**:
- [ ] Appropriate for security/compliance needs
- [ ] Layered defense for critical systems
- [ ] Performance impact acceptable
- [ ] `runInParallel` set appropriately
- [ ] Not used for business logic

### Context & State

- [ ] Context type is defined
- [ ] Context focused on what's needed
- [ ] No global mutable state
- [ ] Type safety throughout

### Testing

- [ ] Tests exist for main workflows
- [ ] Tests use real LLM (not mocked)
- [ ] Edge cases covered
- [ ] Error handling tested
- [ ] Tool routing tested
- [ ] Guardrails tested

### Performance

- [ ] Streaming enabled for long responses
- [ ] Parallel execution where possible
- [ ] No unnecessary sequential waits
- [ ] Tool caching if appropriate
- [ ] Token usage monitored

### Security

- [ ] No secrets in instructions
- [ ] Input sanitization for external systems
- [ ] PII handling appropriate
- [ ] Guardrails for sensitive operations

## Common Issues

**Red Flags**:
- Vague instructions
- 20+ tools on one agent
- Circular handoffs
- Throwing exceptions in tools
- Global state
- No tests
- Secrets in code

## Review Process

1. Read agent configuration
2. Check each tool individually
3. Review orchestration pattern
4. Verify guardrails (if any)
5. Check test coverage
6. Look for anti-patterns
7. Test key workflows manually
8. Document findings

## Output

Provide:
- **Strengths**: What's well done
- **Issues**: Problems to fix (prioritized)
- **Recommendations**: Specific improvements
- **Test gaps**: What's not tested
