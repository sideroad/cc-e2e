# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2024-12-01

### Added
- Initial release
- `cc-e2e init` command to scaffold E2E testing infrastructure
- `cc-e2e update` command to update templates
- `cc-e2e add` command to add specific components
- Claude Code slash commands:
  - `/e2e:init` - Analyze project and adapt configuration
  - `/e2e:generate` - Full E2E generation workflow
  - `/e2e:case-generate` - Generate test cases with browser verification
  - `/e2e:code-generate` - Generate test code with browser verification
  - `/e2e:qg-case` - Quality gate for test cases
  - `/e2e:qg-code` - Quality gate for test code
  - `/e2e:validate-gap-case` - Analyze missing test cases
  - `/e2e:validate-gap-code` - Analyze missing test code
  - `/e2e:steering` - Run tests and update progress
- Playwright configuration template
- Authentication support with `.auth.md`
- Documentation templates for test design and progress tracking
- Coding standard for Playwright best practices
- Two-phase setup (CLI scaffolding + Claude Code adaptation)
- Browser verification requirement for test generation
