'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const terminal = fs.readFileSync('demo-terminal.js', 'utf8');
const signup = fs.readFileSync('demo-account.js', 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
test('demo role is isolated from client-linked accounts', () => {
  const start = terminal.indexOf('async function validateAccess(user)');
  const end = terminal.indexOf('async function enter(user)', start);
  assert.notEqual(start, -1); assert.notEqual(end, -1);
  const guard = terminal.slice(start, end);
  assert.match(guard, /profile\.role==='demo'/);
  assert.match(guard, /profile\.role==='admin'\|\|profile\.role==='investor'\|\|profile\.role==='demo'/);
  assert.match(terminal, /select\('client_id,state'\)\.eq\('user_id',state\.user\.id\)/);
  assert.match(terminal, /clientId=state\.client\?\.id\|\|null/);
});
test('self-service OTP route and demo terminal are wired', () => {
  const rewrites = vercel.rewrites || [];
  assert.ok(rewrites.some(route => route.source === '/demo' && route.destination === '/demo-account.html'));
  assert.ok(rewrites.some(route => route.source === '/demo-terminal' && route.destination === '/demo-terminal.html'));
  assert.match(signup, /signInWithOtp/); assert.match(signup, /verifyOtp/);
  assert.match(signup, /captchaToken/); assert.match(signup, /demo-terminal\.html/);
  for (const file of ['demo-account.html','demo-account.css','demo-account.js','demo-terminal.html','demo-terminal.css','demo-terminal.js']) assert.ok(fs.statSync(file).size > 0,file);
});
