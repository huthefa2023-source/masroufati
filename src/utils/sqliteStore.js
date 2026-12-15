import { Capacitor } from '@capacitor/core';

let db = null;
let queue = Promise.resolve();

const enqueue = (fn) => {
  queue = queue.then(fn).catch((e) => console.error('SQLite err:', e));
  return queue;
};

export async function initSqliteDb() {
  if (!Capacitor.isNativePlatform()) return null;
  if (db) return db;
  try {
    const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    const ret = await sqlite.checkConnectionsConsistency();
    const isConn = (await sqlite.isConnection('masroufati', false)).result;
    db = (ret.result && isConn)
      ? await sqlite.retrieveConnection('masroufati', false)
      : await sqlite.createConnection('masroufati', false, 'no-encryption', 1, false);
    await db.open();
    await db.execute(`
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, name TEXT, type TEXT, currency TEXT, phone TEXT);
      CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, accountId TEXT, kind TEXT, source TEXT, amount REAL, date TEXT, notes TEXT, receiptImg TEXT);
      CREATE TABLE IF NOT EXISTS debts (id TEXT PRIMARY KEY, person TEXT, phone TEXT, direction TEXT, amount REAL, paid REAL, currency TEXT, date TEXT, dueDate TEXT, notes TEXT, paymentsJson TEXT);
      CREATE TABLE IF NOT EXISTS kv_store (k TEXT PRIMARY KEY, v TEXT);
    `);
    return db;
  } catch (e) {
    console.error('SQLite init failed:', e);
    db = null;
    return null;
  }
}

export function saveAccountsSql(list) {
  if (!db) return;
  return enqueue(async () => {
    await db.run('DELETE FROM accounts');
    for (const a of list) {
      await db.run('INSERT INTO accounts (id,name,type,currency,phone) VALUES (?,?,?,?,?)', [a.id, a.name, a.type || 'شخصي', a.currency, a.phone || '']);
    }
  });
}

export function saveTransactionsSql(list) {
  if (!db) return;
  return enqueue(async () => {
    await db.run('DELETE FROM transactions');
    for (const t of list) {
      await db.run('INSERT INTO transactions (id,accountId,kind,source,amount,date,notes,receiptImg) VALUES (?,?,?,?,?,?,?,?)', [t.id, t.accountId, t.kind, t.source || '', Number(t.amount) || 0, t.date || '', t.notes || '', t.receiptImg || '']);
    }
  });
}

export function saveDebtsSql(list) {
  if (!db) return;
  return enqueue(async () => {
    await db.run('DELETE FROM debts');
    for (const d of list) {
      await db.run('INSERT INTO debts (id,person,phone,direction,amount,paid,currency,date,dueDate,notes,paymentsJson) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [d.id, d.person, d.phone || '', d.direction, Number(d.amount) || 0, Number(d.paid || 0), d.currency, d.date || '', d.dueDate || '', d.notes || '', JSON.stringify(d.payments || [])]);
    }
  });
}

export function saveKvSql(key, val) {
  if (!db) return;
  return enqueue(async () => {
    await db.run('INSERT OR REPLACE INTO kv_store (k,v) VALUES (?,?)', [key, JSON.stringify(val)]);
  });
}

export async function loadOrMigrateSqlite(lsFallback) {
  const conn = await initSqliteDb();
  if (!conn) return null;
  const kvRes = await conn.query('SELECT k, v FROM kv_store');
  const kv = {};
  (kvRes.values || []).forEach((r) => { try { kv[r.k] = JSON.parse(r.v); } catch {} });
  if (!kv.migrated_v1) {
    if (lsFallback.accounts?.length) await saveAccountsSql(lsFallback.accounts);
    if (lsFallback.transactions?.length) await saveTransactionsSql(lsFallback.transactions);
    if (lsFallback.debts?.length) await saveDebtsSql(lsFallback.debts);
    await saveKvSql('budgets', lsFallback.budgets || {});
    await saveKvSql('recurring', lsFallback.recurring || []);
    await saveKvSql('migrated_v1', true);
    return { ...lsFallback, migrated: true };
  }
  const accRes = await conn.query('SELECT * FROM accounts');
  const txRes = await conn.query('SELECT * FROM transactions');
  const debtRes = await conn.query('SELECT * FROM debts');
  return {
    accounts: accRes.values || [],
    transactions: txRes.values || [],
    debts: (debtRes.values || []).map((d) => ({ ...d, payments: (() => { try { return JSON.parse(d.paymentsJson || '[]'); } catch { return []; } })() })),
    budgets: kv.budgets || {},
    recurring: kv.recurring || []
  };
}
