import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { join } from 'path';
import { copyTemplates, copySingleTemplate, hasExistingSetup, detectProjectType } from '../utils/template.js';

export async function init(options) {
  const targetDir = process.cwd();

  console.log(chalk.blue('\n🚀 Claude E2E Setup\n'));

  // Check for existing setup
  if (hasExistingSetup(targetDir)) {
    console.log(chalk.yellow('⚠️  Existing E2E setup detected.'));
    if (!options.yes) {
      const { proceed } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'proceed',
          message: 'Do you want to overwrite existing files?',
          default: false,
        },
      ]);
      if (!proceed) {
        console.log(chalk.gray('Aborted.'));
        return;
      }
    }
  }

  // Detect project type
  const projectInfo = detectProjectType(targetDir);
  console.log(chalk.gray(`Detected project type: ${projectInfo.type || 'unknown'}`));
  if (projectInfo.framework) {
    console.log(chalk.gray(`Framework: ${projectInfo.framework}`));
  }

  // Collect configuration
  // Note: Authentication is determined by /e2e:init command, not by CLI
  let config = {
    baseUrl: 'http://localhost:3000',
    testDir: 'playwright-tests',
    docsDir: 'docs/e2e',
  };

  if (!options.yes) {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'baseUrl',
        message: 'Development server URL:',
        default: 'http://localhost:3000',
      },
      {
        type: 'input',
        name: 'testDir',
        message: 'Test directory:',
        default: 'playwright-tests',
      },
      {
        type: 'input',
        name: 'docsDir',
        message: 'Documentation directory:',
        default: 'docs/e2e',
      },
    ]);

    config = { ...config, ...answers };
  }

  console.log('\n');

  // Copy templates
  const spinner = ora('Setting up E2E infrastructure...').start();

  try {
    // 1. Copy Claude commands
    spinner.text = 'Copying Claude Code commands...';
    const commandsResult = await copyTemplates(
      'commands',
      join(targetDir, '.claude', 'commands', 'e2e'),
      config,
      { force: options.yes, skipExisting: !options.yes }
    );

    // 2. Copy config files
    spinner.text = 'Creating configuration files...';
    const configResult = await copyTemplates(
      'config',
      join(targetDir, '.claude'),
      config,
      { force: options.yes, skipExisting: !options.yes }
    );

    // 3. Copy docs (unless --no-docs)
    let docsResult = { copied: [], skipped: [] };
    if (options.docs !== false) {
      spinner.text = 'Creating documentation templates...';
      docsResult = await copyTemplates(
        'docs',
        join(targetDir, config.docsDir),
        config,
        { force: options.yes, skipExisting: !options.yes }
      );
    }

    // 4. Copy coding standard
    spinner.text = 'Creating coding standard...';
    const codingStandardResult = await copyTemplates(
      'coding-standard',
      join(targetDir, 'docs', 'coding-standard'),
      config,
      { force: options.yes, skipExisting: !options.yes }
    );

    // 5. Copy test directory structure
    spinner.text = 'Creating test directory structure...';
    const testDirResult = await copyTemplates(
      'playwright-tests',
      join(targetDir, config.testDir),
      config,
      { force: options.yes, skipExisting: !options.yes }
    );

    // 6. Copy playwright.config.ts to project root (auth-neutral)
    // Note: /e2e:init will modify this based on auth detection
    spinner.text = 'Creating Playwright configuration...';
    const playwrightConfigPath = join(targetDir, 'playwright.config.ts');
    const playwrightConfigResult = await copySingleTemplate(
      'playwright.config.ts',
      playwrightConfigPath,
      config,
      { force: options.yes, skipExisting: !options.yes }
    );

    spinner.succeed('E2E infrastructure setup complete!');

    // Summary
    console.log(chalk.green('\n✅ Setup complete!\n'));

    console.log(chalk.bold('Files created:'));
    const allCopied = [
      ...commandsResult.copied.map(f => `.claude/commands/e2e${f}`),
      ...configResult.copied.map(f => f.startsWith('[root]/') ? f.replace('[root]/', '') : `.claude${f}`),
      ...docsResult.copied.map(f => `${config.docsDir}${f}`),
      ...codingStandardResult.copied.map(f => `docs/coding-standard${f}`),
      ...testDirResult.copied.map(f => `${config.testDir}${f}`),
      ...(playwrightConfigResult.success ? ['playwright.config.ts'] : []),
    ];

    allCopied.forEach(f => console.log(chalk.gray(`  - ${f}`)));

    const allSkipped = [
      ...commandsResult.skipped,
      ...configResult.skipped,
      ...docsResult.skipped,
      ...codingStandardResult.skipped,
      ...testDirResult.skipped,
      ...(playwrightConfigResult.skipped ? ['playwright.config.ts'] : []),
    ];

    if (allSkipped.length > 0) {
      console.log(chalk.yellow(`\nSkipped (already exist): ${allSkipped.length} files`));
    }

    // Next steps
    console.log(chalk.bold('\n📋 Next steps:\n'));
    console.log('  1. Review and customize configuration:');
    console.log(chalk.cyan(`     ${join('.claude', 'e2e-config.md')}`));
    console.log('');
    console.log('  2. Initialize E2E environment (detects auth requirements):');
    console.log(chalk.cyan('     /e2e:init'));
    console.log('');
    console.log('  3. Generate test cases:');
    console.log(chalk.cyan('     /e2e:case-generate'));
    console.log('');
    console.log('  4. Start the full generation:');
    console.log(chalk.cyan('     /e2e:generate'));

  } catch (error) {
    spinner.fail('Setup failed');
    console.error(chalk.red(`\nError: ${error.message}`));
    process.exit(1);
  }
}
