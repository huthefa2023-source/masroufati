import { useMemo } from 'react';
import { fmt } from '../utils/ledgerCore';

export default function AnalyticsCard({ accounts, transactions, currency }) {
  const monthKey = new Date().toISOString().slice(0, 7);

  const data = useMemo(() => {
    const ids = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
    const list = transactions.filter((t) => ids.has(t.accountId) && String(t.date).startsWith(monthKey));
    const inc = list.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    const cats = {};
    list.filter((t) => t.kind === 'expense').forEach((t) => {
      const k = t.source || 'أخرى';
      cats[k] = (cats[k] || 0) + t.amount;
    });
    const topCats = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { inc, exp, topCats };
  }, [accounts, transactions, currency, monthKey]);

  const maxBar = Math.max(data.inc, data.exp, 1);

  return (
    <div className="card">
      <h3 className="card-title">إحصائيات الشهر ({currency})</h3>
      <div className="chart-row">
        <span>الدخل</span>
        <div className="chart-track"><div className="chart-fill fill-in" style={{ width: `${(data.inc / maxBar) * 100}%` }} /></div>
        <b>{fmt(data.inc)}</b>
      </div>
      <div className="chart-row">
        <span>الخرج</span>
        <div className="chart-track"><div className="chart-fill fill-out" style={{ width: `${(data.exp / maxBar) * 100}%` }} /></div>
        <b>{fmt(data.exp)}</b>
      </div>
      {data.topCats.length > 0 && (
        <div className="top-cats">
          <small className="muted">أكثر بنود الصرف هذا الشهر:</small>
          {data.topCats.map(([name, val]) => (
            <div key={name} className="chart-row">
              <span>{name}</span>
              <div className="chart-track"><div className="chart-fill fill-teal" style={{ width: `${(val / Math.max(data.exp, 1)) * 100}%` }} /></div>
              <b>{fmt(val)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
