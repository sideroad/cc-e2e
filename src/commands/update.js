import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { existsSync } from 'fs';
import { join } from 'path';
import fsExtra from 'fs-extra';
import { copyTemplates, hasExistingSetup } from '../utils/template.js';

const { readFile } = fsExtra;

export async function update(options) {
  const targetDir = process.cwd();

  console.log(chalk.blue('\n🔄 Claude E2E Update\n'));

  // Check for existing setup
  if (!hasExistingSetup(targetDir)) {
    console.log(chalk.yellow('⚠️  No existing E2E setup found.'));
    console.log(chalk.gray('Run `cc-e2e init` to set up E2E infrastructure.'));
    return;
  }

  // Read existing config if available
  let config = {
    testDir: 'playwright-tests',
    docsDir: 'docs/e2e',
    baseUrl: 'http://localhost:3000',
    authRequired: true,
  };

  const configPath = join(targetDir, '.claude', 'e2e-config.md');
  if (existsSync(configPath)) {
    try {
      const configContent = await readFile(configPath, 'utf-8');
      // Parse config from markdown table (simple extraction)
      const testDirMatch = configContent.match(/テストディレクトリ\s*\|\s*`([^`]+)`/);
      const docsDirMatch = configContent.match(/ドキュメントディレクトリ\s*\|\s*`([^`]+)`/);

      if (testDirMatch) config.testDir = testDirMatch[1].replace(/\/$/, '');
      if (docsDirMatch) config.docsDir = docsDirMatch[1].replace(/\/$/, '');
    } catch {
      // Use defaults
    }
  }

  // Confirm update
  if (!options.force) {
    const { proceed } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'proceed',
        message: options.commandsOnly
          ? 'Update .claude/commands/e2e/ to the latest version?'
          : 'Update all E2E templates to the latest version?',
        default: true,
      },
    ]);

    if (!proceed) {
      console.log(chalk.gray('Aborted.'));
      return;
    }
  }

  const spinner = ora('Updating E2E infrastructure...').start();

  try {
    const results = [];

    // Always update commands
    spinner.text = 'Updating Claude Code commands...';
    const commandsResult = await copyTemplates(
      'commands',
      join(targetDir, '.claude', 'commands', 'e2e'),
      config,
      { force: true }
    );
    results.push({ name: 'commands', ...commandsResult });

    if (!options.commandsOnly) {
      // Update common file
      spinner.text = 'Updating common rules...';
      const configResult = await copyTemplates(
        'config',
        join(targetDir, '.claude'),
        config,
        { force: false, skipExisting: true } // Don't overwrite user config
      );
      results.push({ name: 'config', ...configResult });

      // Update coding standard
      spinner.text = 'Updating coding standard...';
      const codingStandardResult = await copyTemplates(
        'coding-standard',
        join(targetDir, 'docs', 'coding-standard'),
        config,
        { force: true }
      );
      results.push({ name: 'coding-standard', ...codingStandardResult });
    }

    spinner.succeed('Update complete!');

    // Summary
    console.log(chalk.green('\n✅ Update complete!\n'));

    let totalCopied = 0;
    let totalSkipped = 0;

    for (const result of results) {
      if (result.copied.length > 0) {
        console.log(chalk.bold(`${result.name}:`));
        result.copied.forEach(f => console.log(chalk.gray(`  ✓ ${f}`)));
        totalCopied += result.copied.length;
      }
      totalSkipped += result.skipped.length;
    }

    console.log(chalk.gray(`\nUpdated: ${totalCopied} files`));
    if (totalSkipped > 0) {
      console.log(chalk.gray(`Skipped: ${totalSkipped} files (preserved existing)`));
    }

  } catch (error) {
    spinner.fail('Update failed');
    console.error(chalk.red(`\nError: ${error.message}`));
    process.exit(1);
  }
}
