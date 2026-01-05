import * as logger from "./logger";

export interface CreateOptions {
  title: string;
  description?: string;
  assignee?: string;
  component?: string;
  dryRun?: boolean;
}

export async function createIssue(options: CreateOptions): Promise<string> {
  logger.debug("Creating Jira issue with options:", options);

  let cmdParts = ["jira", "issue", "create", "-tTask", `-s${options.title}`];

  if (options.description) {
    cmdParts.push(`-b${options.description}`);
  }
  if (options.assignee) {
    cmdParts.push(`-a${options.assignee}`);
  }
  if (options.component) {
    cmdParts.push(`-C${options.component}`);
  }
  cmdParts.push("--no-input", "--raw");

  const cmdStr = cmdParts
    .map((p) => (p.includes(" ") ? `"${p}"` : p))
    .join(" ");
  logger.debug("Exact command:", cmdStr);

  if (options.dryRun) {
    logger.debug("[DRY RUN] Skipping actual Jira API call");
    const mockIssueKey = "MOCK-12345";
    return mockIssueKey;
  }

  const createResult = await Bun.$`jira issue create -tTask -s${
    options.title
  } ${options.description ? ["-b", options.description] : []} ${
    options.assignee ? ["-a", options.assignee] : []
  } ${
    options.component ? ["-C", options.component] : []
  } --no-input --raw`.text();

  logger.debug("Raw jira output:", createResult);

  const issueData = JSON.parse(createResult);
  const issueKey = issueData.key;

  if (!issueKey) {
    throw new Error("Could not extract issue key from jira output");
  }

  return issueKey;
}

export async function getCurrentUser(): Promise<string> {
  logger.debug("Getting current user...");
  const username = (await Bun.$`jira me`.text()).trim();
  logger.debug("Current user:", username);
  return username;
}

export async function getIssue(
  issueKey: string
): Promise<{ title: string; description: string } | null> {
  try {
    const result = await Bun.$`jira issue view ${issueKey} --raw`.text();
    const data = JSON.parse(result);
    return {
      title: data.fields?.summary || "",
      description: data.fields?.description || "",
    };
  } catch {
    return null;
  }
}
