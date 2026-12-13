const test = require('node:test');             // alat test bawaan Node
const assert = require('node:assert');         // alat pembanding hasil
const { esc } = require('./server');           // fungsi yang dites

test('esc menetralkan tag HTML', () => {
  assert.strictEqual(esc('<b>'), '&#60;b&#62;');   // < dan > harus berubah jadi kode
});
