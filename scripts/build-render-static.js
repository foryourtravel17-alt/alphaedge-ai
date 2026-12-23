'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const STATIC_FILES = [
  'index.html',
  'admin.html',
  'terms.html',
  'investor-demo.html',
  'investor-demo.js',
  'investor-demo.css',
  'investor-preview.html',
  'investor-preview.js',
  'investor-preview.css',
  'paper-engine.js',
  'app.js',
  'charts.js',
  'style.css'
];
const SYMBOLS = ['nifty', 'banknifty', 'btcusdt', 'ethusdt'];
const TIMEFRAMES = ['5m', '15m', '1h', '1d'];

function fail(message) {
  throw new Error('[render-static-build] ' + message);
}

function copyFile(relativePath) {
  const source = path.join(ROOT, relativePath);
  const destination = path.join(DIST, relativePath);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    fail('Required static asset is missing: ' + relativePath);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function validateFixtures() {
  const sourceDirectory = path.join(ROOT, 'data', 'bars');
  const destinationDirectory = path.join(DIST, 'data', 'bars');
  fs.mkdirSync(destinationDirectory, { recursive: true });

  for (const symbol of SYMBOLS) {
    const filename = symbol + '.json';
    const source = path.join(sourceDirectory, filename);
    if (!fs.existsSync(source)) fail('Missing illustrative fixture: ' + filename);

    const payload = JSON.parse(fs.readFileSync(source, 'utf8'));
    if (!String(payload.notice || '').includes('ILLUSTRATIVE')) {
      fail(filename + ' is missing its ILLUSTRATIVE notice');
    }
    for (const timeframe of TIMEFRAMES) {
      const bars = payload.timeframes && payload.timeframes[timeframe];
      if (!Array.isArray(bars) || bars.length < 100) {
        fail(filename + ' has an invalid ' + timeframe + ' fixture');
      }
    }
    fs.copyFileSync(source, path.join(destinationDirectory, filename));
  }
}

function validateBlueprint() {
  const yaml = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
  const required = [
    'name: alphaedge-ai-preview',
    'runtime: static',
    'staticPublishPath: ./dist',
    'autoDeployTrigger: checksPass',
    'source: /a-x7k2',
    'destination: /admin.html',
    'source: /terms',
    'destination: /terms.html',
    'source: /d',
    'destination: /index.html',
    'source: /investor-demo',
    'destination: /investor-demo.html',
    'source: /investor-preview',
    'destination: /investor-preview.html'
  ];
  for (const marker of required) {
    if (!yaml.includes(marker)) fail('Render Blueprint is missing: ' + marker);
  }
}

function validateOutput() {
  const forbidden = [
    'api',
    'supabase',
    'tests',
    'scripts',
    '.github',
    'HANDOVER.md',
    'README.md',
    'vercel.json',
    path.join('data', 'clients.json')
  ];
  for (const relativePath of forbidden) {
    if (fs.existsSync(path.join(DIST, relativePath))) {
      fail('A non-public deployment file was copied: ' + relativePath);
    }
  }

  for (const relativePath of STATIC_FILES) {
    if (!fs.existsSync(path.join(DIST, relativePath))) {
      fail('Static output is missing: ' + relativePath);
    }
  }

  for (const file of ['charts.js', 'investor-demo.js', 'investor-preview.js']) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (source.includes("fetch('/api/bars") || source.includes('fetch("/api/bars')) {
      fail(file + ' must read committed fixture JSON, not the Vercel-only API route');
    }
  }
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  validateBlueprint();
  for (const file of STATIC_FILES) copyFile(file);
  validateFixtures();
  validateOutput();
  console.log('Render static bundle ready: ' + STATIC_FILES.length +
    ' application assets and ' + SYMBOLS.length + ' illustrative fixture sets.');
}

try {
  main();
} catch (error) {
  console.error(error && error.message ? error.message : error);
  process.exitCode = 1;
}
