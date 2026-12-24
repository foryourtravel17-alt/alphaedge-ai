'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('server worker candle validation rejects negative volume like browser engine', () => {
  const worker = fs.readFileSync(path.join(__dirname, '../supabase/functions/paper-worker/index.ts'), 'utf8');
  assert.match(worker, /b\.volume>=0/);
  assert.match(worker, /function valid\(b:Bar\)/);
});
