import { chromium, FullConfig } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

async function globalSetup(config: FullConfig) {
  const authFile = path.join(__dirname, '.auth', 'user.json');

  // Check if auth file exists
  if (!fs.existsSync(authFile)) {
    console.log('⚠️  Authentication file not found. Creating empty auth state...');
    const authDir = path.dirname(authFile);
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }
    fs.writeFileSync(authFile, JSON.stringify({
      cookies: [],
      origins: []
    }));
    console.log('📝 Please run your auth refresh command to set up authentication.');
    return;
  }

  console.log('✅ Authentication file found.');
}

export default globalSetup;
