// 14 号模块（互评信用）规则测试：全部使用虚拟数据，不启动服务、不访问网络。
const test = require('node:test');
const assert = require('node:assert/strict');
const plain = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app/14/engine.js'), 'utf8');
const names = '{compute,computeFromRecords,creditTable,publicCredit,visibleRatings,assertNoRatingLeak,campusCredit,seedRows,ids}';
// 跨 vm 上下文的对象原型不同，结构性比较用宽松版 deepEqual。
const same = (a, b, msg = '') => plain.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);
const eq = same;
function load(extra = {}) {
  const ctx = vm.createContext({ structuredClone, console, ...extra });
  return vm.runInContext(source + '\n;(' + names + ')', ctx);
}
function fakeStorage() {
  const map = new Map();
  return { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), map };
}
const iso = t => new Date(t).toISOString();
const T0 = Date.parse('2026-12-01T00:00:00Z'), MIN = 60000, DAY = 1440 * MIN;
// 构造一条与 square.js 签收订单同形的订单
function doneOrder(i, owner, helper, created, ratings = {}) {
  return { id: 'SQ-' + i, stage: 'done', owner, helper, food: '饭', created, ratings, refused: [], events: [] };
}

test('computeFromRecords 与 compute 在同一批记录上结果一致', () => {
  const storage = fakeStorage();
  const m = load({ localStorage: storage });
  const R = [];
  for (let i = 0; i < 30; i++) {
    const a = 'D' + String(50 + i % 3).padStart(2, '0'), b = 'D' + String(60 + i % 4).padStart(2, '0');
    const at = T0 - (200 - i) * 37 * MIN;
    const complete = i % 9 !== 0;
    const scores = i % 5 === 0 ? [] : [
      { from: a, to: b, at: at + MIN, stars: 1 + i % 5, note: '顺利交接' },
      { from: b, to: a, at: at + 2 * MIN, stars: 5 - i % 3, note: '' }
    ];
    R.push({ id: 'LAN-' + i, from: a, to: b, at, complete, item: '带饭互助', external: true, scores, ...(complete ? {} : { defaulter: a }) });
  }
  const viaCompute = m.compute({}, R);
  const viaRecords = m.computeFromRecords(m.seedRows.concat(R));
  same(viaRecords.stats, viaCompute.stats, 'stats 应一致');
  same(viaRecords.events, viaCompute.events, 'events（含 reasons/open）应一致');
  same(viaRecords.records.map(o => o.id), viaCompute.records.map(o => o.id), 'records 排序应一致');
  assert.equal(storage.map.has('tunt.credit'),false,'禁止缓存其他席位的信用分');
});

test('computeFromRecords 不合并基线、不触碰 localStorage、不改动入参', () => {
  const boom = new Proxy({}, { get: (_, k) => { throw Error('不得访问 localStorage.' + String(k)); } });
  const m = load({ localStorage: boom });
  // 前两条双评（计入分值），第三条未履约且单评（不计入 star，只记违约）
  const R = [1, 2, 3].map(i => ({ id: 'X-' + i, from: 'D01', to: 'D02', at: T0 - i * DAY, complete: i !== 3, item: 'x', defaulter: 'D01',
    scores: [{ from: 'D01', to: 'D02', at: T0 - i * DAY, stars: 5, note: '很好' }].concat(i === 3 ? [] : [{ from: 'D02', to: 'D01', at: T0 - i * DAY + MIN, stars: 5, note: '' }]) }));
  const before = JSON.stringify(R);
  const r = m.computeFromRecords(R);
  assert.equal(r.records.length, 3);
  assert.equal(JSON.stringify(R), before, '入参记录不得被修改');
  assert.equal(r.stats.D02.count, 2); assert.equal(r.stats.D02.sum, 10);
  assert.equal(r.stats.D01.bad, 1);
  assert.equal(r.events.length, 5);
  assert.equal(r.stats.D02.count, 2, '单评记录不计入分值');
});

test('creditTable：全部订单输入与调用者无关、结果稳定，只输出 seatId→score', () => {
  const m = load({ localStorage: fakeStorage() });
  const all = [];
  for (let i = 0; i < 220; i++) {
    const owner = 'D50', helper = 'D' + String(51 + i % 2).padStart(2, '0'), created = T0 - (300 - i) * 90 * MIN;
    const ratings = i % 7 === 0 ? {} : { D50: { target: helper, stars: 5, note: '准时', at: iso(created) }, [helper]: { target: 'D50', stars: 4, note: '不错', at: iso(created + MIN) } };
    all.push(doneOrder(i, owner, helper, created, ratings));
  }
  all.push(doneOrder(900, 'D51', 'D52', T0, {}));                       // 非签收阶段不算
  all.push({ ...doneOrder(901, 'D51', 'D52', T0, {}), stage: 'accepted' });
  all.push({ ...doneOrder(902, 'D51', 'D52', T0, {}), seed: true });     // 演示种子单不算
  all.push(doneOrder(0, 'D50', 'D51', all[0].created, all[0].ratings));  // 重复 id 去重
  const table = m.creditTable(all);
  same(table, m.creditTable(all.slice().reverse()), '顺序无关');
  same(table, m.creditTable(all.slice()), '重复调用结果一致');
  for (const [k, v] of Object.entries(table)) { assert.match(k, /^D\d{2}$/); assert.ok(Number.isInteger(v), k + ' 的分值应为整数'); }
  assert.doesNotMatch(JSON.stringify(table), /stars|note|reasons|events/, '表格不得携带评价明细');
  // 与现有 campusCredit 对同一人一致：D51 能看到自己参与的全部订单，因此两边分数相同
  assert.equal(table.D51, m.campusCredit({ me: 'D51', orders: all }).stats.D51.score);
  // 只给某席位可见的订单时，未参与者的分数会退回基线（这正是 14-1 要在服务端避免的裁剪）
  const visibleTo50 = all.filter(o => o.owner === 'D50' || o.helper === 'D50');
  same(m.creditTable(visibleTo50.filter(o => o.owner === 'D53' || o.helper === 'D53')), m.creditTable([]), '第三人视角下退回基线');
  assert.notEqual(table.D51, m.creditTable([]).D51, '全量订单与空输入对同一人应不同');
  assert.equal(m.creditTable([]).D00, 88, '空输入等于 242 条模拟基线');
});

test('computeFromRecords 标记三类异常：同伴互刷、短时密评、复制好评', () => {
  const m = load({ localStorage: fakeStorage() });
  let i = 0;
  const both = (a, b, at, sa, sb, note) => ({ id: 'A-' + (++i), from: a, to: b, at, complete: true, item: 'x', scores: [
    { from: a, to: b, at: at + MIN, stars: sa, note }, { from: b, to: a, at: at + 2 * MIN, stars: sb, note: '还行' }] });
  // 同伴互刷：同一对 7 天内 4 次（间隔 1 天，避开 10 分钟阈值；星级与文案各异，避开复制好评）
  const pair = [0, 1, 2, 3].map(k => both('D10', 'D11', T0 - (10 - k) * DAY, 2 + k, 5 - k, ['准时', '沟通顺畅', '顺利', '谢谢'][k]));
  const ev = m.computeFromRecords(pair).events;
  eq(ev.find(e => e.id === 'A-4' && e.from === 'D10').reasons, ['同伴互刷']);
  eq(ev.find(e => e.id === 'A-3' && e.from === 'D10').reasons, []);
  // 短时密评：同一人 10 分钟内 4 次（对象各不相同，避开互刷）
  const rush = [0, 1, 2, 3].map(k => both('D20', 'D2' + k, T0 - (50 - k * 3) * MIN, 3 + k % 2, 4, '正常'));
  eq(m.computeFromRecords(rush).events.find(e => e.id === 'A-8' && e.from === 'D20').reasons, ['短时密评']);
  // 复制好评：同一人 1 天内 3 次 5 星且同文（≥6 字）
  const copy = [0, 1, 2].map(k => both('D30', 'D4' + k, T0 - (30 - k) * DAY / 2, 5, 4, '又快又轻松，满分好评！'));
  eq(m.computeFromRecords(copy).events.find(e => e.id === 'A-11' && e.from === 'D30').reasons, ['复制好评']);
});

test('visibleRatings：双评完成前只见自己那条，双评后互见，第三方为空', () => {
  const m = load({ localStorage: fakeStorage() });
  const r50 = { target: 'D51', stars: 5, note: '又快又轻松', at: iso(T0) }, r51 = { target: 'D50', stars: 4, note: '有点慢', at: iso(T0 + MIN) };
  const mk = (o, ratings, events, extra = {}) => ({ ...doneOrder(o, 'D50', 'D51', T0, ratings), events, ...extra });
  const publish = { type: 'PUBLISH', from: 'D50', to: '', label: '发布了订单' };
  const rated = from => ({ type: 'RATED', from, to: from === 'D50' ? 'D51' : 'D50', label: '已评价 ' + (from === 'D50' ? 5 : 4) + ' 星。', payload: from === 'D50' ? r50 : r51 });
  const single = mk(1, { D50: r50 }, [publish, rated('D50')]);
  const owner = m.visibleRatings(single, 'D50');
  same(Object.keys(owner.ratings), ['D50']); assert.equal(owner.events.filter(e => e.type === 'RATED').length, 1); assert.equal(owner.events[0].type, 'PUBLISH');
  const helper = m.visibleRatings(single, 'D51');
  eq(helper.ratings, {}); eq(helper.events.map(e => e.type), ['PUBLISH'], '不得出现对方的 RATED 事件');
  assert.doesNotMatch(JSON.stringify(helper), /又快又轻松|已评价/, '文案与嵌套载荷里也不得读出对方评价');
  const both = mk(2, { D50: r50, D51: r51 }, [publish, rated('D50'), rated('D51')]);
  same(Object.keys(m.visibleRatings(both, 'D50').ratings).sort(), ['D50', 'D51']);
  assert.equal(m.visibleRatings(both, 'D51').events.filter(e => e.type === 'RATED').length, 2);
  for (const viewer of ['D52', '', undefined]) {
    const t = m.visibleRatings(both, viewer);
    eq(t.ratings, {}); eq(t.events, []);
  }
  // 返回值是副本，改动不影响原订单
  m.visibleRatings(single, 'D50').ratings.D50.stars = 1; m.visibleRatings(single, 'D50').events.length = 0;
  assert.equal(single.ratings.D50.stars, 5); assert.equal(single.events.length, 2);
  // 模拟订单同样适用：虚拟帮手按 square.js 的 party() 语义不是当事人，得到空对象与空数组
  const sim = mk(3, { D50: r50 }, [publish, rated('D50')], { simulated: true });
  eq(m.visibleRatings(sim, 'D51'), { ratings: {}, events: [] });
  assert.equal(Object.keys(m.visibleRatings(sim, 'D50').ratings)[0], 'D50');
});

test('assertNoRatingLeak：裁剪后的视图 ok，未裁剪的原始订单与日记文案不 ok', () => {
  const m = load({ localStorage: fakeStorage() });
  const r50 = { target: 'D51', stars: 5, note: '又快又轻松', at: iso(T0) }, r51 = { target: 'D50', stars: 4, note: '有点慢', at: iso(T0 + MIN) };
  const events = [{ type: 'PUBLISH', from: 'D50', to: '', label: '发布了订单' }, { type: 'RATED', from: 'D50', to: 'D51', label: '已评价 5 星。', payload: r50 }];
  const order = { ...doneOrder(7, 'D50', 'D51', T0, { D50: r50 }), events, peerRated: true };
  const row = viewer => ({ id: order.id, stage: 'done', owner: 'D50', helper: 'D51', me: viewer, peerRated: true, ...m.visibleRatings(order, viewer) });
  eq(m.assertNoRatingLeak(row('D51')), { ok: true, leaks: [] });
  eq(m.assertNoRatingLeak(row('D50')), { ok: true, leaks: [] });
  eq(m.assertNoRatingLeak({ ...row('D50'), me: undefined }, 'D50'), { ok: true, leaks: [] }, '可用第二参数指明浏览者');
  const raw = m.assertNoRatingLeak({ ...order, me: 'D51' });
  assert.equal(raw.ok, false); assert.ok(raw.leaks.length >= 2, raw.leaks.join('; '));
  assert.equal(m.assertNoRatingLeak({ ...order, me: 'D52' }).ok, false);
  const both = { ...order, ratings: { D50: r50, D51: r51 }, events: events.concat({ type: 'RATED', from: 'D51', to: 'D50', label: '已评价 4 星。', payload: r51 }) };
  assert.equal(m.assertNoRatingLeak({ ...both, me: 'D51' }).ok, true, '双评完成后当事人互见不算泄漏');
  assert.equal(m.assertNoRatingLeak({ ...both, me: 'D52' }).ok, false, '双评完成后对第三方仍是泄漏');
  // 日记式文案：对方署名的“已评价 N 星”
  const journal = { me: 'D51', peer: '小禾', log: [['我', '已签收'], ['小禾', '已评价 5 星。']] };
  const j = m.assertNoRatingLeak(journal); assert.equal(j.ok, false); assert.match(j.leaks.join(), /已评价/);
  assert.equal(m.assertNoRatingLeak({ me: 'D50', peer: '阿柚', log: [['我', '已评价 5 星。']] }).ok, true, '本人署名的评价不算泄漏');
  assert.equal(m.assertNoRatingLeak({ log: [['小禾', '已评价 5 星。']] }).ok, false, '缺少浏览者身份时不得放行');
});

test('publicCredit 只给档位；engine.js 可在 Node 中 require 且不依赖 localStorage', () => {
  const eng = require(path.join(__dirname, '..', 'app/14/engine.js'));
  for (const n of ['computeFromRecords', 'creditTable', 'publicCredit', 'visibleRatings', 'assertNoRatingLeak']) assert.equal(typeof eng[n], 'function', n);
  const expect = [[100, '信用优良'], [80, '信用优良'], [79, '信用良好'], [60, '信用良好'], [59, '信用一般'], [40, '信用一般'], [39, '信用待提升'], [0, '信用待提升'], [NaN, '信用待提升']];
  for (const [score, label] of expect) assert.deepEqual(eng.publicCredit(score), { level: { 信用优良: 'A', 信用良好: 'B', 信用一般: 'C', 信用待提升: 'D' }[label], label });
  assert.deepEqual(Object.keys(eng.publicCredit(93)), ['level', 'label'], '不得回传具体分值');
});
