import test from 'node:test';
import assert from 'node:assert/strict';
import { uid, sanitizeCell, utf8ToBase64, getAccountStats, calcHeroStats, validateBackupPayload } from '../src/utils/ledgerCore.js';

test('uid generates unique IDs', () => {
  assert.equal(new Set(Array.from({ length: 50 }, () => uid())).size, 50);
});
test('sanitizeCell prevents Excel formula injection', () => {
  assert.equal(sanitizeCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(sanitizeCell('راتب'), 'راتب');
});
test('utf8ToBase64 preserves Arabic text', () => {
  const s = 'مصروفاتي - ريال يمني';
  assert.equal(Buffer.from(utf8ToBase64(s), 'base64').toString('utf8'), s);
});
test('getAccountStats computes running balance', () => {
  const st = getAccountStats([{ id: '1', accountId: 'a', kind: 'income', amount: 500, date: '2026-12-01' }, { id: '2', accountId: 'a', kind: 'expense', amount: 200, date: '2026-12-02' }], 'a');
  assert.equal(st.net, 300);
  assert.deepEqual(st.list.map((x) => x.runningBalance), [500, 300]);
});
test('calcHeroStats isolates currencies', () => {
  assert.equal(calcHeroStats([{ id: '1', currency: 'YER' }], [{ accountId: '1', kind: 'income', amount: 100 }], 'SAR').net, 0);
});
test('validateBackupPayload rejects invalid JSON structures', () => {
  assert.equal(validateBackupPayload({}).ok, false);
});
