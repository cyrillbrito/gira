import { homedir } from "os";
import { join } from "path";
import { existsSync } from "fs";
import * as logger from "./logger";

export const CONFIG_FILE = join(homedir(), ".gira.json");

export interface Config {
  anthropicKey?: string;
  jiraUrl?: string;
  jiraComponent?: string;
  [key: string]: any;
}

export async function loadConfig(): Promise<Config> {
  logger.debug("Loading config from:", CONFIG_FILE);

  if (!existsSync(CONFIG_FILE)) {
    logger.debug("Config file doesn't exist, returning empty config");
    return {};
  }

  const file = Bun.file(CONFIG_FILE);
  const text = await file.text();
  return JSON.parse(text);
}

export async function saveConfig(config: Config): Promise<void> {
  logger.debug("Saving config to:", CONFIG_FILE);
  await Bun.write(CONFIG_FILE, JSON.stringify(config, null, 2));
  logger.debug("Config saved successfully");
}

export async function getAnthropicKey(): Promise<string | undefined> {
  const config = await loadConfig();
  return config.anthropicKey;
}

export async function getJiraUrl(): Promise<string | undefined> {
  const config = await loadConfig();
  return config.jiraUrl;
}

export async function getJiraComponent(): Promise<string | undefined> {
  const config = await loadConfig();
  return config.jiraComponent;
}

export async function requireJiraUrl(): Promise<string> {
  const url = await getJiraUrl();
  if (!url) {
    throw new Error("Jira URL not configured");
  }
  return url;
}
