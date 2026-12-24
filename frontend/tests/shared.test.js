'use strict';

require('../js/shared.js');

const assert = require('node:assert/strict');
const shared = globalThis.ZhkhShared;

assert.equal(shared.formatPhoneDigits('89181234567'), '+7 (918) 123-45-67');
assert.equal(shared.formatPhoneDigits('79181234567'), '+7 (918) 123-45-67');
assert.equal(shared.formatPhoneDigits('9'), '+7 (9');
assert.equal(shared.formatPhoneDigits(''), '');
assert.equal(shared.maskPhone('8 (918) 123-45-67'), '+7 (918) 123-45-67');
assert.equal(shared.maskPhone('+7 918 123 45 67 extra'), '+7 (918) 123-45-67');
assert.equal(shared.phoneBackspace('+7 (918) 123-45-67', 8), '+7 (911) 234-56-7');
assert.equal(shared.phoneBackspace('+7 (918) 123-45-67', 6), null);
assert.equal(shared.phoneBackspace('+7 (918) 123-45-67', 0), null);

assert.equal(shared.maskTime('1230'), '12:30');
assert.equal(shared.maskTime('9:30'), '09:30');
assert.equal(shared.maskTime('12'), '12');
assert.equal(shared.maskTime('12:'), '12:');
assert.equal(shared.maskTime('12345'), '12:34');
assert.equal(shared.timeBackspace('12:30', 3), '01:30');
assert.equal(shared.timeBackspace('12:30', 5), null);
assert.equal(shared.timeBackspace('12:30', 2), null);

assert.equal(shared.parseDateValue('2026-12-21') instanceof Date, true);
assert.equal(shared.parseDateValue('2026-02-30'), null);
assert.equal(shared.parseDateValue('2026-2-1'), null);
assert.equal(shared.parseDateValue('2024-02-29') instanceof Date, true);
assert.equal(shared.parseDateValue('2025-02-29'), null);
assert.equal(shared.parseServiceId('12'), 12);
assert.equal(shared.parseServiceId('0'), null);
assert.equal(shared.parseServiceId('abc'), null);
assert.equal(shared.parseServiceId(null), null);

assert.deepEqual(shared.parseTimeValue('23:59'), { hours: 23, minutes: 59 });
assert.equal(shared.parseTimeValue('24:00'), null);
assert.equal(shared.parseTimeValue('9:30'), null);

const combined = shared.combineDateTime(
  shared.parseDateValue('2026-12-21'),
  shared.parseTimeValue('09:05')
);
assert.equal(combined.getFullYear(), 2026);
assert.equal(combined.getMonth(), 11);
assert.equal(combined.getDate(), 21);
assert.equal(combined.getHours(), 9);
assert.equal(combined.getMinutes(), 5);
assert.equal(shared.toDateInputValue(combined), '2026-12-21');

console.log('shared.js checks passed');
