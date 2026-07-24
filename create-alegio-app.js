#!/usr/bin/env node

/**
 * CLI Tooling: create-alegio-app
 * Generates a new production-ready Alegio.js application
 */

import fs from 'fs';
import path from 'path';

const projectName = process.argv[2] || 'my-alegio-app';
const targetDir = path.resolve(process.cwd(), projectName);

console.log(`\n🚀 Initializing new Alegio.js application in '${projectName}'...\n`);

if (fs.existsSync(targetDir)) {
  console.error(`❌ Directory '${projectName}' already exists! Choose a different name or remove the existing folder.`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

// Create package.json
const pkgJson = {
  name: projectName,
  version: "0.1.0",
  private: true,
  type: "module",
  scripts: {
    "dev": "python -m http.server 8080",
    "test": "node test.js"
  },
  dependencies: {
    "alegio": "^0.1.0-alpha.1"
  }
};

fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify(pkgJson, null, 2));

// Create index.html
const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${projectName} — Powered by Alegio.js</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0b0f19; color: #f3f4f6; padding: 2rem; }
    .card { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 1.5rem; border-radius: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>🚀 Welcome to ${projectName}</h1>
    <p>Built with <strong>Alegio.js</strong> — Boundaryless, Local-First, Resumable Web Framework.</p>
  </div>
  <script type="module" src="app.js"></script>
</body>
</html>`;

fs.writeFileSync(path.join(targetDir, 'index.html'), indexHtml);

// Create app.js
const appJs = `import { liveSignal } from './alegio.js';

const [count, setCount] = liveSignal('counter', 0);
console.log('Alegio.js initialized in ${projectName}');
`;

fs.writeFileSync(path.join(targetDir, 'app.js'), appJs);

console.log(`✅ Project '${projectName}' successfully created!`);
console.log(`\nNext steps:\n  cd ${projectName}\n  npm run dev\n`);
