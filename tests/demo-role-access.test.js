'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const terminal = fs.readFileSync('investor-demo.js', 'utf8');
const signup = fs.readFileSync('demo-account.js', 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

test('unlinked demo profiles enter their own paper account without a client record', () => {
  const start = terminal.indexOf('async function validateAccess(user)');
  const end = terminal.indexOf('async function enter(user)', start);
  assert.notEqual(start, -1, 'validateAccess must exist');
  assert.notEqual(end, -1, 'enter must follow validateAccess');
  const guard = terminal.slice(start, end);
  const demoAccess = guard.indexOf("profile.role==='demo'");
  const clientLinkRequired = guard.indexOf('if(!profile.client_id)');
  assert.notEqual(demoAccess, -1, 'demo role must have an explicit access path');
  assert.ok(clientLinkRequired === -1 || demoAccess < clientLinkRequired,
    'unlinked demo profiles must return before the client_id requirement');
  assert.match(guard, /profile\.role==='demo'\)return \{profile,client:null\}/,
    'demo accounts must use the user-owned, unlinked paper account');
  assert.match(terminal, /select\('client_id,state'\)\.eq\('user_id',state\.user\.id\)/,
    'paper account reads must remain scoped to the authenticated user');
  assert.match(terminal, /clientId=state\.client\?\.id\|\|null/,
    'demo paper accounts must remain unlinked from client records');
});

test('self-service OTP route and assets remain wired', () => {
  const rewrites = vercel.rewrites || [];
  assert.ok(rewrites.some(route => route.source === '/demo' && route.destination === '/demo-account.html'));
  assert.ok(rewrites.some(route => route.source === '/d' && route.destination === '/index.html'),
    'existing /d private-link and OTP entry route must remain');
  assert.match(signup, /signInWithOtp/);
  assert.match(signup, /verifyOtp/);
  assert.match(signup, /captchaToken/);
  for (const file of ['demo-account.html', 'demo-account.css', 'demo-account.js']) {
    assert.ok(fs.statSync(file).size > 0, file + ' must exist and be non-empty');
  }
});
