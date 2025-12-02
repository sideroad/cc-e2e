import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, readdirSync, statSync, readFileSync } from 'fs';
import fsExtra from 'fs-extra';

const { ensureDir, readFile, writeFile } = fsExtra;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export const TEMPLATES_DIR = join(__dirname, '..', '..', 'templates');

/**
 * Get available template categories
 */
export function getTemplateCategories() {
  return ['commands', 'config', 'docs', 'coding-standard', 'playwright-tests'];
}

/**
 * Conditional template mappings
 * Key: source filename pattern to match
 * Value: { condition: function to check, outputName: target filename }
 *
 * Files matching the key will be:
 * - Skipped if condition returns false
 * - Renamed to outputName when copied
 *
 * Note: Authentication is determined by /e2e:init command, not by CLI.
 * CLI scaffolds auth-neutral templates, and /e2e:init adapts based on project analysis.
 */
const CONDITIONAL_TEMPLATES = {
  // Use auth-neutral global-setup by default (placeholder)
  // /e2e:init will replace this based on auth detection
  'global-setup-auth.ts': {
    condition: () => false, // Skip auth version during CLI
    outputName: 'global-setup.ts',
  },
  'global-setup-no-auth.ts': {
    condition: () => true, // Use no-auth version as default placeholder
    outputName: 'global-setup.ts',
  },
  // auth.md is not copied by CLI; /e2e:init creates it if needed
  'auth.md': {
    condition: () => false, // Skip during CLI
    outputName: '.auth.md',
    targetOverride: (targetDir) => join(targetDir, '..', '.auth.md'),
  },
  // Use auth-neutral e2e-config.md; /e2e:init will update it
  // Skip auth-specific versions during CLI
  'e2e-config-auth.md': {
    condition: () => false, // Skip auth version during CLI
    outputName: 'e2e-config.md',
  },
  'e2e-config-no-auth.md': {
    condition: () => false, // Skip no-auth version during CLI
    outputName: 'e2e-config.md',
  },
  // Use auth-neutral e2e-config.md (TBD)
  'e2e-config.md': {
    condition: () => true, // Use auth-neutral version
    outputName: 'e2e-config.md',
  },
  '.gitkeep': {
    // Always include .auth directory structure (for consistency)
    // /e2e:init will use it if auth is detected
    condition: () => true,
    outputName: '.gitkeep',
  },
};

/**
 * Copy templates to target directory with variable substitution
 * @param {string} category - Template category
 * @param {string} targetDir - Target directory
 * @param {object} variables - Variables to substitute in templates
 * @param {object} options - Copy options
 */
export async function copyTemplates(category, targetDir, variables = {}, options = {}) {
  const { force = false, skipExisting = false } = options;
  const sourceDir = join(TEMPLATES_DIR, category);

  if (!existsSync(sourceDir)) {
    throw new Error(`Template category '${category}' not found`);
  }

  const files = getAllFiles(sourceDir);
  const results = { copied: [], skipped: [], errors: [] };

  for (const file of files) {
    const relativePath = file.replace(sourceDir, '');
    const fileName = relativePath.split('/').pop();

    // Handle conditional templates
    let outputFileName = fileName;
    let customTargetPath = null;
    if (CONDITIONAL_TEMPLATES[fileName]) {
      const { condition, outputName, targetOverride } = CONDITIONAL_TEMPLATES[fileName];
      if (!condition(variables, relativePath)) {
        // Skip this file variant if condition is not met
        continue;
      }
      outputFileName = outputName;
      if (targetOverride) {
        customTargetPath = targetOverride(targetDir, variables);
      }
    }

    // Calculate output path with potentially renamed filename
    const outputRelativePath = relativePath.replace(fileName, outputFileName);
    const targetPath = customTargetPath || join(targetDir, outputRelativePath);

    // For display purposes, calculate relative path from targetDir for custom paths
    let displayPath;
    if (customTargetPath) {
      // For custom target paths, show the filename only with indicator it's at project root
      const fileName = customTargetPath.split('/').pop();
      displayPath = `[root]/${fileName}`;
    } else {
      displayPath = outputRelativePath;
    }

    try {
      if (existsSync(targetPath) && !force) {
        if (skipExisting) {
          results.skipped.push(displayPath);
          continue;
        }
      }

      await ensureDir(dirname(targetPath));

      // Read and substitute variables
      let content = await readFile(file, 'utf-8');
      content = substituteVariables(content, variables);

      await writeFile(targetPath, content);
      results.copied.push(displayPath);
    } catch (error) {
      results.errors.push({ path: displayPath, error: error.message });
    }
  }

  return results;
}

/**
 * Copy a single template file to target path with variable substitution
 * @param {string} templateName - Template filename in TEMPLATES_DIR
 * @param {string} targetPath - Target file path
 * @param {object} variables - Variables to substitute in template
 * @param {object} options - Copy options
 * @returns {object} Result object with success status
 */
export async function copySingleTemplate(templateName, targetPath, variables = {}, options = {}) {
  const { force = false, skipExisting = false } = options;
  const sourcePath = join(TEMPLATES_DIR, templateName);

  if (!existsSync(sourcePath)) {
    return { success: false, error: `Template '${templateName}' not found` };
  }

  if (existsSync(targetPath) && !force) {
    if (skipExisting) {
      return { success: false, skipped: true };
    }
  }

  try {
    await ensureDir(dirname(targetPath));
    let content = await readFile(sourcePath, 'utf-8');
    content = substituteVariables(content, variables);
    await writeFile(targetPath, content);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Substitute template variables
 * @param {string} content - Template content
 * @param {object} variables - Variables to substitute
 */
function substituteVariables(content, variables) {
  let result = content;

  for (const [key, value] of Object.entries(variables)) {
    const pattern = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    result = result.replace(pattern, value);
  }

  return result;
}

/**
 * Get all files recursively
 * @param {string} dir - Directory path
 */
function getAllFiles(dir) {
  const files = [];

  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...getAllFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Check if directory has existing E2E setup
 * @param {string} targetDir - Target directory
 */
export function hasExistingSetup(targetDir) {
  const checks = [
    join(targetDir, '.claude', 'commands', 'e2e'),
    join(targetDir, '.claude', 'e2e-config.md'),
    join(targetDir, 'docs', 'e2e'),
  ];

  return checks.some(path => existsSync(path));
}

/**
 * Detect project type
 * @param {string} targetDir - Target directory
 */
export function detectProjectType(targetDir) {
  const packageJsonPath = join(targetDir, 'package.json');

  if (!existsSync(packageJsonPath)) {
    return { type: 'unknown', framework: null };
  }

  try {
    const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };

    let framework = null;
    if (deps['next']) framework = 'next';
    else if (deps['react']) framework = 'react';
    else if (deps['vue']) framework = 'vue';
    else if (deps['express']) framework = 'express';

    const hasPlaywright = !!deps['@playwright/test'];
    const hasCypress = !!deps['cypress'];

    return {
      type: 'node',
      framework,
      hasPlaywright,
      hasCypress,
    };
  } catch {
    return { type: 'unknown', framework: null };
  }
}
