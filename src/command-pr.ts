import { Command } from "commander";
import { confirm, input, select } from "@inquirer/prompts";
import * as logger from "./logger";
import { generatePRDescription } from "./ai";
import { getIssue } from "./jira";
import { requireJiraUrl } from "./config";

// Extract Jira issue key from branch name (e.g., "PROJ-123-feature" -> "PROJ-123")
function extractIssueKey(branchName: string): string | null {
  const match = branchName.match(/^([A-Z]+-\d+)/);
  return match?.[1] ?? null;
}

// Get list of local branches sorted by most recent commit (only with issue keys)
async function getRecentBranches(): Promise<string[]> {
  const result =
    await Bun.$`git for-each-ref --sort=-committerdate refs/heads --format='%(refname:short)' --count=50`.text();
  return result
    .trim()
    .split("\n")
    .filter((b) => b && extractIssueKey(b));
}

// Get base branch
function getBaseBranch(): string {
  return "develop";
}

// Get commits between base and current branch
async function getCommits(base: string, branch: string): Promise<string> {
  const result =
    await Bun.$`git log ${base}..${branch} --oneline --no-decorate`.text();
  return result.trim();
}

// Get diff stats and limited diff content
async function getDiff(
  base: string,
  branch: string,
  maxChars = 4000
): Promise<string> {
  const stats = await Bun.$`git diff ${base}...${branch} --stat`.text();
  const diff = await Bun.$`git diff ${base}...${branch}`.text();

  // Truncate diff if too long
  const truncatedDiff =
    diff.length > maxChars
      ? diff.slice(0, maxChars) + "\n... (truncated)"
      : diff;

  return `${stats}\n\n${truncatedDiff}`;
}

export const prCommand = new Command("pr")
  .description("Create a GitHub PR with AI-generated description")
  .action(async (_options, command) => {
    const globalOpts = command.optsWithGlobals();
    const dryRun = globalOpts.dryRun || false;

    // Validate config early
    const jiraUrl = await requireJiraUrl();

    // Get and select branch
    const branches = await getRecentBranches();

    if (branches.length === 0) {
      logger.error("No branches with issue keys found (e.g., PROJ-123-feature)");
      return;
    }

    const branch = await select({
      message: "Select branch:",
      choices: branches.map((b) => ({ value: b, name: b })),
    });

    // Extract issue key from branch name
    const issueKey = extractIssueKey(branch);
    if (!issueKey) {
      logger.error(`Could not extract issue key from branch: ${branch}`);
      logger.error(
        "Branch name must start with issue key (e.g., PROJ-123-feature)"
      );
      return;
    }

    const jiraIssueUrl = `${jiraUrl}/browse/${issueKey}`;

    // Fetch Jira issue info
    logger.info("Fetching Jira issue...");
    const jiraIssue = await getIssue(issueKey);

    // Get base branch and diff info
    const baseBranch = getBaseBranch();
    const commits = await getCommits(baseBranch, branch);
    const diff = await getDiff(baseBranch, branch);

    if (!commits) {
      logger.error(`No commits found between ${baseBranch} and ${branch}`);
      return;
    }

    logger.info(`\nCommits:\n${commits}\n`);

    // Ask about AI generation
    const useAI = await confirm({
      message: "Generate title and description with AI?",
      default: true,
    });

    let title: string;
    let description: string;

    if (useAI) {
      logger.info("Generating...");
      const generated = await generatePRDescription(commits, diff, jiraIssue);

      logger.info("\n--- Generated ---");
      logger.info(`Title: ${generated.title}`);
      logger.info(`Description:\n${generated.description}`);
      logger.info("-----------------\n");

      const action = await select({
        message: "How to proceed?",
        choices: [
          { value: "accept", name: "Accept" },
          { value: "edit", name: "Edit manually" },
          { value: "retry", name: "Retry" },
        ],
      });

      if (action === "retry") {
        logger.info("Regenerating...");
        const retried = await generatePRDescription(commits, diff, jiraIssue);
        title = retried.title;
        description = retried.description;

        logger.info("\n--- Generated ---");
        logger.info(`Title: ${title}`);
        logger.info(`Description:\n${description}`);
        logger.info("-----------------\n");

        const retryAction = await select({
          message: "How to proceed?",
          choices: [
            { value: "accept", name: "Accept" },
            { value: "edit", name: "Edit manually" },
          ],
        });

        if (retryAction === "edit") {
          title = await input({
            message: "Title:",
            default: title,
            required: true,
          });
          description = await input({
            message: "Description:",
            default: description,
          });
        }
      } else if (action === "edit") {
        title = await input({
          message: "Title:",
          default: generated.title,
          required: true,
        });
        description = await input({
          message: "Description:",
          default: generated.description,
        });
      } else {
        title = generated.title;
        description = generated.description;
      }
    } else {
      title = await input({ message: "Title:", required: true });
      description = await input({ message: "Description:" });
    }

    // Prepend issue key to title
    const fullTitle = `${issueKey} ${title}`;

    // Add Jira link to description
    const fullDescription = `${description}\n\n---\n${jiraIssueUrl}`;

    logger.info("\n--- Final PR ---");
    logger.info(`Title: ${fullTitle}`);
    logger.info(`Description:\n${fullDescription}`);
    logger.info("----------------\n");

    const createPR = await confirm({
      message: "Create PR?",
      default: true,
    });

    if (!createPR) {
      logger.info("Cancelled");
      return;
    }

    if (dryRun) {
      logger.info("[DRY RUN] Would push branch and create PR - skipping");
      return;
    }

    // Push branch if needed
    try {
      await Bun.$`git push -u origin ${branch}`.quiet();
    } catch {
      // Already pushed or other issue - continue anyway
    }

    // Create PR
    try {
      const result =
        await Bun.$`gh pr create --base ${baseBranch} --head ${branch} --title ${fullTitle} --body ${fullDescription}`.text();
      logger.info(`\n${result}`);
    } catch (error) {
      logger.error(`Failed to create PR: ${error}`);
    }
  });
