#!/usr/bin/env bun
import { Command } from "commander";
import * as logger from "./logger";
import { createCommand } from "./command-create";
import { prCommand } from "./command-pr";

const program = new Command();

program
  .name("gira")
  .description("CLI tool for Jira & development flow")
  .version("0.0.1")
  .option("--debug", "Enable debug logging")
  .option("--dry-run", "Simulate commands without calling Jira API")
  .hook("preAction", (thisCommand) => {
    const opts = thisCommand.optsWithGlobals();
    if (opts.debug) {
      logger.setDebug(true);
      logger.debug("Debug mode enabled");
    }
    if (opts.dryRun) {
      logger.info(
        "[DRY RUN] Simulation mode - no actual Jira API calls will be made\n"
      );
    }
  });

program.addCommand(createCommand);
program.addCommand(prCommand);

program.parse();
