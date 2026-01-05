import { Command } from "commander";
import { confirm, input, select } from "@inquirer/prompts";
import * as logger from "./logger";
import { createIssue, getCurrentUser } from "./jira";
import { generateTitleAndDescription, generateDescription } from "./ai";
import { requireJiraUrl, getJiraComponent } from "./config";

type TitleDescriptionResult = {
  title: string;
  description: string;
  slug?: string;
};

async function getTitleAndDescription(
  aiMode: string
): Promise<TitleDescriptionResult> {
  // No AI - manual entry
  if (aiMode === "none") {
    const title = await input({
      message: "Title:",
      required: true,
    });

    const description = await input({
      message: "Description:",
    });

    return { title, description: description };
  }

  // Manual title, AI description
  if (aiMode === "description") {
    const title = await input({
      message: "Title:",
      required: true,
    });

    const context = await input({
      message: "Explain the card/provide context:",
      required: true,
    });

    logger.info("Generating description...");

    let result = await generateDescription(title, context);
    let description = result.description;
    let slug = result.slug;

    logger.info("\n--- Generated Description ---");
    logger.info(description);
    logger.info("-----------------------------\n");

    const action = await select({
      message: "How would you like to proceed?",
      choices: [
        { value: "accept", name: "Accept and continue" },
        { value: "edit", name: "Edit manually" },
        { value: "retry", name: "Try again with new context" },
      ],
    });

    if (action === "edit") {
      description = await input({
        message: "Description:",
        default: description,
      });
    } else if (action === "retry") {
      const retryContext = await input({
        message: "Explain the card/provide context:",
        required: true,
      });

      logger.info("Generating description...");
      result = await generateDescription(title, retryContext);
      description = result.description;
      slug = result.slug;

      logger.info("\n--- Generated Description ---");
      logger.info(description);
      logger.info("-----------------------------\n");

      const retryAction = await select({
        message: "How would you like to proceed?",
        choices: [
          { value: "accept", name: "Accept and continue" },
          { value: "edit", name: "Edit manually" },
        ],
      });

      if (retryAction === "edit") {
        description = await input({
          message: "Description:",
          default: description,
        });
      }
    }

    return { title, description: description || "TBD", slug };
  }

  // AI generates both title and description
  const context = await input({
    message: "Explain the card/provide context:",
    required: true,
  });

  logger.info("Generating title and description...");

  let generated = await generateTitleAndDescription(context);
  let title = generated.title;
  let description = generated.description;
  let slug = generated.slug;

  logger.info("\n--- Generated Content ---");
  logger.info(`Title: ${title}`);
  logger.info(`Description:\n${description}`);
  logger.info("-------------------------\n");

  const action = await select({
    message: "How would you like to proceed?",
    choices: [
      { value: "accept", name: "Accept and continue" },
      { value: "edit", name: "Edit manually" },
      { value: "retry", name: "Try again with new context" },
    ],
  });

  if (action === "edit") {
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

  if (action === "retry") {
    const retryContext = await input({
      message: "Explain the card/provide context:",
      required: true,
    });

    logger.info("Generating title and description...");
    generated = await generateTitleAndDescription(retryContext);
    title = generated.title;
    description = generated.description;
    slug = generated.slug;

    logger.info("\n--- Generated Content ---");
    logger.info(`Title: ${title}`);
    logger.info(`Description:\n${description}`);
    logger.info("-------------------------\n");

    const retryAction = await select({
      message: "How would you like to proceed?",
      choices: [
        { value: "accept", name: "Accept and continue" },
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
  }

  return { title, description: description || "", slug };
}

export const createCommand = new Command("create")
  .description("Create a Jira issue with post-creation setup")
  .action(async (options, command) => {
    const globalOpts = command.optsWithGlobals();
    const dryRun = globalOpts.dryRun || false;

    // Validate config early
    const jiraUrl = await requireJiraUrl();
    const jiraComponent = await getJiraComponent();

    // Ask user how they want to use AI
    const aiMode = await select({
      message: "Use AI for:",
      choices: [
        { value: "both", name: "Title + Description" },
        { value: "description", name: "Just Description" },
        { value: "none", name: "No AI" },
      ],
    });

    // Get title and description (and slug if AI was used)
    const {
      title,
      description,
      slug: generatedSlug,
    } = await getTitleAndDescription(aiMode);

    // Ask if user wants to assign to self
    const assignToSelf = await confirm({
      message: "Assign to yourself?",
      default: true,
    });

    const username = assignToSelf ? await getCurrentUser() : undefined;

    // Ask about component (only if configured)
    let componentName: string | undefined;
    if (jiraComponent) {
      const addComponent = await confirm({
        message: `Add component '${jiraComponent}'?`,
        default: true,
      });
      componentName = addComponent ? jiraComponent : undefined;
    }

    // Create the issue
    const issueKey = await createIssue({
      title,
      description: description || undefined,
      assignee: username,
      component: componentName,
      dryRun,
    });

    logger.info(`✓ Issue ${issueKey} created successfully!`);

    const issueUrl = `${jiraUrl}/browse/${issueKey}`;
    logger.info(`\n✓ Issue ${issueKey} setup complete!`);
    logger.info(`🔗 ${issueUrl}`);

    // Ask if user wants to create GitButler branch
    const createBranch = await confirm({
      message: "Create GitButler branch?",
      default: true,
    });

    if (createBranch) {
      let slug: string;

      // If AI was used, slug already generated; otherwise ask user
      if (generatedSlug) {
        slug = generatedSlug;
        logger.info(`Branch slug: ${slug}`);
      } else {
        slug = await input({
          message: "Branch slug (1-2 words, kebab-case):",
          required: true,
        });
      }

      const branchName = `${issueKey}-${slug}`;

      try {
        await Bun.$`but branch new ${branchName}`;
        logger.info(`✓ GitButler branch '${branchName}' created!`);
      } catch (error) {
        logger.error(`Failed to create branch: ${error}`);
      }
    }
  });
