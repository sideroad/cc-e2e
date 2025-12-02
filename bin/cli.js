#!/usr/bin/env node

import { program } from 'commander';
import { init } from '../src/commands/init.js';
import { update } from '../src/commands/update.js';
import { add } from '../src/commands/add.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));

program
  .name('cc-e2e')
  .description('CLI tool to scaffold E2E testing infrastructure for Claude Code projects')
  .version(pkg.version);

program
  .command('init')
  .description('Initialize E2E testing infrastructure in a new project')
  .option('-y, --yes', 'Skip prompts and use defaults')
  .option('--no-docs', 'Skip documentation templates')
  .action(init);

program
  .command('update')
  .description('Update E2E commands and templates to the latest version')
  .option('--commands-only', 'Only update .claude/commands/e2e/')
  .option('--force', 'Overwrite existing files without prompting')
  .action(update);

program
  .command('add <component>')
  .description('Add specific components (commands, config, docs, coding-standard)')
  .option('--force', 'Overwrite existing files')
  .action(add);

program.parse();
