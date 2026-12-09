const fs = require('fs');
const PLUGIN = require('path').dirname(__dirname);

let Captured = null;
const base = {
  $: function () { throw new Error('this.$ should be stubbed in the test'); },
  get: function (k) { return this._data[k]; },
  parent: function () { return false; },
};

global.acf = {
  Field: { extend: function (proto) { return Object.assign(Object.create(base), proto); } },
  registerFieldType: function (F) { Captured = F; },
  val: function (el, v) { el.__written = v; return true; },
  parseArgs: function (a, b) { return Object.assign({}, b, a); },
  isget: function () { return undefined; },
  __: function (s) { return s; },
  getFields: function () { return []; },
  newMediaPopup: function () {},
};
global.jQuery = function () {};
global.jQuery.proxy = function (fn, ctx) { return fn.bind(ctx); };

eval(fs.readFileSync(PLUGIN + '/assets/js/input.js', 'utf8'));

if (!Captured) { console.log('FAIL: acf.registerFieldType was never called'); process.exit(1); }
console.log('registerFieldType called with type:', JSON.stringify(Captured.type));

let fails = 0;
function ck(ok, why) { console.log((ok ? '  PASS  ' : '  FAIL  ') + why); if (!ok) fails++; }

function makeField() {
  const top = { __written: null, val: () => '' };
  const left = { __written: null, val: () => '' };
  const picker = { css: function (o) { this.__css = o; } };
  const f = Object.create(Captured);
  f.$top = () => top;
  f.$left = () => left;
  f.$picker = () => picker;
  return { f, top, left, picker };
}
function layer(w, h, x0 = 0, y0 = 0) {
  return { 0: { getBoundingClientRect: () => ({ left: x0, top: y0, width: w, height: h }) } };
}

ck(Captured.type === 'focuspoint', 'field type string is exactly "focuspoint" (contract #8)');

let t = makeField();
t.f.onClickLayer({ clientX: 100, clientY: 50 }, layer(200, 100));
ck(t.left.__written === '50' && t.top.__written === '50', 'a dead-centre click writes 50/50');

t = makeField();
t.f.onClickLayer({ clientX: 0, clientY: 0 }, layer(200, 100));
ck(t.left.__written === '0' && t.top.__written === '0', 'a top-left click writes the STRING "0", not "0.00" — contract #6 depends on this exact serialisation');

t = makeField();
t.f.onClickLayer({ clientX: 200, clientY: 100 }, layer(200, 100));
ck(t.left.__written === '100' && t.top.__written === '100', 'a bottom-right click writes 100/100 and does not overshoot');

t = makeField();
t.f.onClickLayer({ clientX: -30, clientY: 150 }, layer(200, 100));
ck(t.left.__written === '0' && t.top.__written === '100', 'a click dragged outside the layer is clamped into 0..100 (contract #3)');

t = makeField();
t.f.onClickLayer({ clientX: 25, clientY: 40 }, layer(200, 100));
ck(t.left.__written === '12.5' && t.top.__written === '40', 'fractional positions keep 2-decimal precision, matching the pre-existing rounding');

t = makeField();
t.f.onClickLayer({ clientX: 150, clientY: 120 }, layer(200, 100, 100, 100));
ck(t.left.__written === '25' && t.top.__written === '20', 'an offset layer uses rect.left/top, so scroll and panel position cannot skew the point');

t = makeField();
t.f.onClickLayer({ clientX: 50, clientY: 25 }, layer(100, 50));
ck(t.left.__written === '50' && t.top.__written === '50',
   'a CSS-SCALED canvas still resolves to 50/50, because getBoundingClientRect() reports post-transform size where offsetX did not (fixes the zoom-out hazard)');

t = makeField();
t.f.onClickLayer({ clientX: 10, clientY: 10 }, layer(200, 0));
ck(t.left.__written === null && t.top.__written === null, 'a zero-height layer writes nothing instead of dividing by zero');

t = makeField();
t.top.val = () => '0'; t.left.val = () => '0';
t.f.renderPicker();
ck(t.picker.__css.top === '0%' && t.picker.__css.left === '0%', 'a stored 0/0 renders the picker at the true top-left, not recentred');

t = makeField();
t.f.renderPicker();
ck(t.picker.__css.top === '50%' && t.picker.__css.left === '50%', 'an empty stored value shows the picker centred');

console.log('\n' + fails + ' failure(s)');
process.exit(fails ? 1 : 0);
