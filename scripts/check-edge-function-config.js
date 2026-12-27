'use strict';

const fs = require('node:fs');
const path = require('node:path');

const functionsRoot = path.join('supabase', 'functions');
const configPath = path.join('supabase', 'config.toml');
const config = fs.readFileSync(configPath, 'utf8');
const functionNames = fs.readdirSync(functionsRoot, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(functionsRoot, entry.name, 'index.ts')))
  .map(entry => entry.name)
  .sort();

// These two functions intentionally remain unresolved pending a separate
// security review. This is an inventory exception, not an auth-setting choice.
const reviewedUnconfigured = ['admin-client-account', 'paper-worker'];
const sections = new Map();
const lines = config.split(/\r?\n/);
let current = null;
for (const line of lines) {
  const header = line.match(/^\[functions\.([a-z0-9-]+)\]$/);
  if (header) {
    current = header[1];
    if (sections.has(current)) {
      throw new Error('Config contains a duplicate function section: ' + current);
    }
    sections.set(current, []);
  } else if (current) {
    if (/^\[/.test(line)) current = null;
    else sections.get(current).push(line);
  }
}

const configuredNames = [...sections.keys()].sort();
const unknownSections = configuredNames.filter(name => !functionNames.includes(name));
if (unknownSections.length) {
  throw new Error('Config contains entries for missing functions: ' + unknownSections.join(', '));
}

for (const name of configuredNames) {
  const values = sections.get(name).filter(line => /^\s*verify_jwt\s*=/.test(line));
  if (values.length !== 1 || !/^\s*verify_jwt\s*=\s*(true|false)\s*(#.*)?$/.test(values[0])) {
    throw new Error(name + ' must declare exactly one explicit boolean verify_jwt value');
  }
}

const missing = functionNames.filter(name => !sections.has(name));
const expected = [...reviewedUnconfigured].sort();
if (JSON.stringify(missing) !== JSON.stringify(expected)) {
  throw new Error('Edge Function config inventory changed. Missing=' + JSON.stringify(missing) +
    '; reviewed exceptions=' + JSON.stringify(expected) +
    '. Review the authentication model before changing config.');
}

if (sections.get('client-dashboard-auth')?.join('\n').match(/verify_jwt\s*=\s*true/) !== null) {
  // Keep the existing repository declaration visible; do not alter its value here.
} else {
  throw new Error('client-dashboard-auth must retain its existing explicit JWT declaration');
}
if (!sections.get('client-dashboard')?.join('\n').match(/verify_jwt\s*=\s*false/)) {
  throw new Error('client-dashboard must retain its existing explicit JWT declaration');
}

console.log('Edge Function config inventory passed.');
console.log('Configured explicitly: ' + configuredNames.join(', '));
console.log('Reviewed unconfigured exceptions: ' + reviewedUnconfigured.join(', '));
