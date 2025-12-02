import chalk from 'chalk';
import ora from 'ora';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { copyTemplates } from '../utils/template.js';

const CATEGORY_MAP = {
  commands: {
    source: 'commands',
    target: '.claude/commands/e2e',
    description: 'Claude Code E2E commands',
  },
  config: {
    source: 'config',
    target: '.claude',
    description: 'E2E configuration files',
  },
  docs: {
    source: 'docs',
    target: 'docs/e2e',
    description: 'E2E documentation templates',
  },
  'coding-standard': {
    source: 'coding-standard',
    target: 'docs/coding-standard',
    description: 'Playwright coding standard',
  },
  'playwright-tests': {
    source: 'playwright-tests',
    target: 'playwright-tests',
    description: 'Playwright test directory structure',
  },
};

/**
 * Read existing config to get authRequired setting
 * @param {string} targetDir - Target directory
 * @returns {object} - Config with authRequired
 */
function readExistingConfig(targetDir) {
  const config = {
    authRequired: true, // Default to true
    testDir: 'playwright-tests',
    docsDir: 'docs/e2e',
  };

  const configPath = join(targetDir, '.claude', 'e2e-config.md');
  if (existsSync(configPath)) {
    try {
      const content = readFileSync(configPath, 'utf-8');

      // Parse authRequired from markdown table
      const authMatch = content.match(/認証が必要\s*\|\s*(true|false)/i);
      if (authMatch) {
        config.authRequired = authMatch[1].toLowerCase() === 'true';
      }

      // Parse testDir from markdown table
      const testDirMatch = content.match(/テストディレクトリ\s*\|\s*`([^`]+)`/);
      if (testDirMatch) {
        config.testDir = testDirMatch[1].replace(/\/$/, '');
      }

      // Parse docsDir from markdown table
      const docsDirMatch = content.match(/ドキュメントディレクトリ\s*\|\s*`([^`]+)`/);
      if (docsDirMatch) {
        config.docsDir = docsDirMatch[1].replace(/\/$/, '');
      }
    } catch {
      // Use defaults
    }
  }

  return config;
}

export async function add(component, options) {
  const targetDir = process.cwd();

  console.log(chalk.blue(`\n📦 Adding ${component}...\n`));

  // Validate component
  if (!CATEGORY_MAP[component]) {
    console.log(chalk.red(`Unknown component: ${component}`));
    console.log(chalk.gray('\nAvailable components:'));
    for (const [key, value] of Object.entries(CATEGORY_MAP)) {
      console.log(chalk.gray(`  - ${key}: ${value.description}`));
    }
    return;
  }

  // Read existing config for authRequired setting
  const config = readExistingConfig(targetDir);

  const category = CATEGORY_MAP[component];

  // Use config-based target for docs and playwright-tests
  let targetPath = category.target;
  if (component === 'docs') {
    targetPath = config.docsDir;
  } else if (component === 'playwright-tests') {
    targetPath = config.testDir;
  }

  const spinner = ora(`Adding ${category.description}...`).start();

  try {
    const result = await copyTemplates(
      category.source,
      join(targetDir, targetPath),
      config,
      { force: options.force, skipExisting: !options.force }
    );

    spinner.succeed(`${category.description} added!`);

    if (result.copied.length > 0) {
      console.log(chalk.bold('\nFiles created:'));
      result.copied.forEach(f => console.log(chalk.gray(`  - ${targetPath}${f}`)));
    }

    if (result.skipped.length > 0) {
      console.log(chalk.yellow(`\nSkipped (already exist): ${result.skipped.length} files`));
      console.log(chalk.gray('Use --force to overwrite existing files.'));
    }

    if (result.errors.length > 0) {
      console.log(chalk.red('\nErrors:'));
      result.errors.forEach(e => console.log(chalk.red(`  - ${e.path}: ${e.error}`)));
    }

  } catch (error) {
    spinner.fail('Failed to add component');
    console.error(chalk.red(`\nError: ${error.message}`));
    process.exit(1);
  }
}
