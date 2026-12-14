export const todayStr = () => new Date().toISOString().split('T')[0];
export const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function safeParseLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) ?? fallback) : fallback;
  } catch { return fallback; }
}

export function sanitizeCell(val) {
  const s = String(val ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function getAccountStats(transactions, accountId) {
  const list = transactions.filter((t) => t.accountId === accountId).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let run = 0;
  const withBal = list.map((t) => {
    const amt = Number(t.amount) || 0;
    run += t.kind === 'income' ? amt : -amt;
    return { ...t, amount: amt, runningBalance: run };
  });
  const inc = withBal.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = withBal.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
  return { count: withBal.length, inc, exp, net: inc - exp, list: withBal };
}

export function calcHeroStats(accounts, transactions, currency) {
  const ids = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
  const list = transactions.filter((t) => ids.has(t.accountId));
  const inc = list.filter((t) => t.kind === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const exp = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  return { inc, exp, net: inc - exp };
}

export function validateBackupPayload(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, error: 'صيغة الملف غير صالحة' };
  const accounts = Array.isArray(d.accounts) ? d.accounts.filter((a) => a && a.id && a.name) : null;
  const transactions = Array.isArray(d.transactions) ? d.transactions.filter((t) => t && t.id && t.accountId && (t.kind === 'income' || t.kind === 'expense') && Number(t.amount) > 0) : null;
  const debts = Array.isArray(d.debts) ? d.debts.filter((x) => x && x.id && x.person && Number(x.amount) > 0) : null;
  if (!accounts && !transactions && !debts) return { ok: false, error: 'الملف لا يحتوي على بيانات صالحة' };
  return { ok: true, accounts, transactions, debts, incomeSources: Array.isArray(d.incomeSources) ? d.incomeSources : null, expenseSources: Array.isArray(d.expenseSources) ? d.expenseSources : null };
}
