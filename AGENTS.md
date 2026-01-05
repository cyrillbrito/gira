CLI wrapper for Jira that streamlines issue creation with sensible defaults.

## Goal

Reduce friction when creating Jira tasks by asking minimal questions upfront and auto-assigning/tagging based on common workflows.

## Tech Stack

- **Runtime**: Bun
- **CLI Framework**: Commander
- **Prompts**: @inquirer/prompts
- **Jira Integration**: [jira-cli](https://github.com/ankitpokhrel/jira-cli)

## Usage

```bash
# Create issue interactively
gira create

# With debug logging
gira create --debug

# Simulate without creating real issue
gira create --dry-run
```

## Project Structure

- `src/index.ts` - CLI commands and user prompts
- `src/jira.ts` - Jira CLI interaction layer
- `src/logger.ts` - Debug logging utilities

# Use bun instead of node

@docs/bun.md
