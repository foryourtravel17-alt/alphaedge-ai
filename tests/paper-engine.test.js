'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../paper-engine.js');
test('BUY entry and exit fills are adverse',()=>{assert.equal(engine.adverseFill(100,'BUY','ENTRY',.001),100.1);assert.equal(engine.adverseFill(100,'BUY','EXIT',.001),99.9);});
test('SELL entry and exit fills are adverse',()=>{assert.equal(engine.adverseFill(100,'SELL','ENTRY',.001),99.9);assert.equal(engine.adverseFill(100,'SELL','EXIT',.001),100.1);});
test('position sizing includes round-trip fees and slippage',()=>{const q=engine.sizeQuantity(100000,.005,100,2,.0005,.001);assert.ok(q>0);assert.ok(q<250);});
test('invalid or excessive risk inputs cannot size a trade',()=>{assert.equal(engine.sizeQuantity(100000,.05,100,2,.0005,.001),0);assert.equal(engine.sizeQuantity(-1,.005,100,2,.0005,.001),0);});
test('net P&L deducts both entry and exit fees',()=>{assert.equal(engine.netPnl('BUY',100,110,2,.001),19.58);});
