## Requirements

| Tool | Required | Description |
|------|----------|-------------|
| [Bun](https://bun.sh) | Yes | JavaScript runtime |
| [jira-cli](https://github.com/ankitpokhrel/jira-cli) | Yes | Jira CLI, must be authenticated |
| [gh](https://cli.github.com) | For `pr` | GitHub CLI, must be authenticated |
| git | Yes | Version control |
| [GitButler CLI](https://gitbutler.com) | No | Optional branch creation |

## Setup

```bash
git clone git@github.com:cyrillbrito/gira.git
cd gira
bun install
bun link
```

After linking, `gira` is available globally.

## Usage

```bash
gira <command> [options]
```

### Global Options

- `--debug` - Enable debug logging
- `--dry-run` - Simulate commands without API calls

### Commands

**create** - Create Jira issue with optional AI-generated title/description, auto-assign, and GitButler branch creation

```bash
gira create
gira create --dry-run
```

**pr** - Create GitHub PR with AI-generated title/description from branch commits and Jira context

```bash
gira pr
gira pr --dry-run
```

## Configuration

Create `~/.gira.json` with your settings:

```json
{
  "jiraUrl": "https://company.atlassian.net",
  "anthropicKey": "sk-ant-api3-...",
  "jiraComponent": "my-service"
}
```

### Required

| Key            | Description                                                      |
| -------------- | ---------------------------------------------------------------- |
| `jiraUrl`      | Your Jira instance base URL, no trailing slash                   |
| `anthropicKey` | Anthropic API key for AI features (title/description generation) |

### Optional

| Key             | Description                                                                           |
| --------------- | ------------------------------------------------------------------------------------- |
| `jiraComponent` | If set, prompts to add this component when creating issues. Skipped if not configured |

## TODO

Sprint
