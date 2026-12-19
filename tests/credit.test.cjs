const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
test('campusCredit', () => {
  const ctx = vm.createContext({ structuredClone });
  const campusCredit = vm.runInContext(fs.readFileSync(__dirname + '/../app/14/engine.js', 'utf8') + '\n;campusCredit', ctx);
  const base = campusCredit({ me: 'D50', orders: [] });
  assert.equal(base.records.length, 242); assert.equal(base.stats.D00.score, 88);
  const t = Date.now() - 180000, orders = Array.from({ length: 4 }, (_, i) => ({ id: 'SQ-' + i, stage: 'done', owner: 'D50', helper: 'D51', food: '饭', created: t + i * 60000, ratings: { D50: { target: 'D51', stars: 5, note: '又快又轻松满分好评', at: new Date(t + i * 60000).toISOString() }, D51: { target: 'D50', stars: 4, note: '', at: new Date(t + i * 60000).toISOString() } } }));
  const r = campusCredit({ me: 'D50', orders });
  const e = r.events.find(e => e.id === 'SQ-3' && e.from === 'D50');
  assert.equal(e.reasons.length, 3);
  assert.equal(r.stats.D51.good, 4); assert.equal(r.stats.D51.count, 2); assert.equal(r.stats.D51.blocked, 2); assert.equal(r.stats.D51.score, 100);
});
