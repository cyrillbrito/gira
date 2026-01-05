import { generateObject, generateText, type LanguageModel } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { getAnthropicKey } from "./config";

// Determine provider from env vars
async function getModel(): Promise<LanguageModel> {
  const anthropicKey = await getAnthropicKey();

  if (anthropicKey) {
    const anthropic = createAnthropic({ apiKey: anthropicKey });
    return anthropic("claude-haiku-4-5");
  }

  throw new Error("No AI provider configured");
}

// Generate title AND description (structured output)
export async function generateTitleAndDescription(context: string) {
  const model = await getModel();

  const result = await generateObject({
    model: model,
    schema: z.object({
      title: z
        .string()
        .describe(
          "Concise, actionable title (5-10 words, start with action verb)"
        ),
      description: z
        .string()
        .describe("Description based strictly on provided context"),
      slug: z
        .string()
        .describe(
          "Very short branch slug (1-2 words max, kebab-case, extract core concept)"
        ),
    }),
    prompt: `Generate a Jira task from this context:

${context}

Guidelines:
- Title: Start with action verb, be specific, 5-10 words max
- Description: Use ONLY information from context. Do not add acceptance criteria, approaches, or details not explicitly mentioned. Use Jira markdown (*, -, h1-h6, {code})
- Slug: 1-2 words max, kebab-case, core concept (e.g., "auth-fix", "api", "docs")`,
    maxRetries: 2,
  });

  return result.object;
}

// Generate PR title and description from commits, diff, and Jira info
export async function generatePRDescription(
  commits: string,
  diff: string,
  jiraIssue: { title: string; description: string } | null
) {
  const model = await getModel();

  const jiraContext = jiraIssue
    ? `JIRA ISSUE:
Title: ${jiraIssue.title}
Description: ${jiraIssue.description}

`
    : "";

  const result = await generateObject({
    model: model,
    schema: z.object({
      title: z.string().describe("Concise PR title, max 10 words"),
      description: z.string().describe("Brief bullet-point summary of changes"),
    }),
    prompt: `Generate PR title and description from this context:

${jiraContext}COMMITS:
${commits}

CHANGES:
${diff}

Guidelines:
- Title: Direct, concise, max 10 words, no issue prefix
- Description: Bullet points only, no fluff, GitHub markdown`,
    maxRetries: 2,
  });

  return result.object;
}

// Generate description only (structured output to include slug)
export async function generateDescription(title: string, context: string) {
  const model = await getModel();

  const result = await generateObject({
    model: model,
    schema: z.object({
      description: z
        .string()
        .describe("Description based strictly on provided context"),
      slug: z
        .string()
        .describe(
          "Very short branch slug (1-2 words max, kebab-case, extract core concept from title)"
        ),
    }),
    prompt: `Generate a Jira task description for this title: "${title}"

Context:
${context}

Guidelines:
- Description: Use ONLY information from context. Do not infer or add details. Use Jira markdown (*, -, h1-h6, {code})
- Slug: 1-2 words max, kebab-case, core concept from title (e.g., "auth-fix", "api", "docs")`,
    maxRetries: 2,
  });

  return result.object;
}
