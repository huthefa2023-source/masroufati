import { useState, useRef, useMemo } from 'react';
import { exportAccountExcel, exportAccountPdf } from '../utils/nativeExport';
import AnalyticsCard from './AnalyticsCard';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function ReportsView({
  accounts, transactions = [], heroCurrency, reportAccountId, setReportAccountId,
  onEditAccount, onDeleteAccount, onEditTx, onDeleteTx,
  onAddTxForAccount, onPreviewReceipt, showToast, getAccountStats
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [accSearch, setAccSearch] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const pdfRef = useRef(null);

  const activeId = selectedId || reportAccountId || null;
  const activeAcc = accounts.find((a) => a.id === activeId);

  const currencyTotals = useMemo(() => {
    const map = {};
    accounts.forEach((a) => {
      const st = getAccountStats(a.id);
      if (!map[a.currency]) map[a.currency] = { inc: 0, exp: 0, net: 0, count: 0 };
      map[a.currency].inc += st.inc;
      map[a.currency].exp += st.exp;
      map[a.currency].net += st.net;
      map[a.currency].count += 1;
    });
    return Object.entries(map);
  }, [accounts, getAccountStats]);

  if (!activeAcc) {
    const list = accounts.filter((a) =>
      a.name.toLowerCase().includes(accSearch.toLowerCase()) ||
      (a.type || '').toLowerCase().includes(accSearch.toLowerCase())
    );
    return (
      <div className="accounts-hub">
        <AnalyticsCard accounts={accounts} transactions={transactions} currency={heroCurrency || accounts[0]?.currency || "ريال يمني (YER)"} />
        {currencyTotals.length > 0 && (
          <div className="card">
            <h3 className="card-title">ملخص الأرصدة حسب العملة</h3>
            {currencyTotals.map(([cur, v]) => (
              <div key={cur} className="debt-currency-row">
                <div><strong>{cur}</strong> <small className="muted">({v.count} حساب)</small></div>
                <div className="debt-currency-nums">
                  <span className="txt-green">+{fmt(v.inc)}</span>
                  <span className="txt-red">-{fmt(v.exp)}</span>
                  <strong>الصافي: {fmt(v.net)}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="card">
          <h3 className="card-title">جميع الحسابات ({accounts.length})</h3>
          <input className="search-input" placeholder="ابحث باسم الحساب أو النوع..." value={accSearch} onChange={(e) => setAccSearch(e.target.value)} />
          {list.length === 0 ? <p className="empty-msg">لا توجد حسابات مطابقة.</p> : (
            <div className="acc-grid">
              {list.map((acc) => {
                const st = getAccountStats(acc.id);
                return (
                  <div key={acc.id} className="acc-item-card" onClick={() => { setSelectedId(acc.id); setReportAccountId(acc.id); }}>
                    <div className="acc-item-top">
                      <div><strong>{acc.name}</strong> <span className="badge badge-paid">{acc.type}</span></div>
                      <span className="muted">{acc.currency}</span>
                    </div>
                    <div className="acc-item-stats">
                      <span className="txt-green">دخل: {fmt(st.inc)}</span>
                      <span className="txt-red">خرج: {fmt(st.exp)}</span>
                      <strong className={st.net >= 0 ? 'txt-green' : 'txt-red'}>
                        {st.net > 0 ? `له: ${fmt(st.net)}` : st.net < 0 ? `عليه: ${fmt(Math.abs(st.net))}` : 'متوازن: 0'}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
  const stats = getAccountStats(activeAcc.id);
  const filteredTx = stats.list.filter((t) => {
    if (fromDate && t.date < fromDate) return false;
    if (toDate && t.date > toDate) return false;
    if (txSearch.trim()) {
      const q = txSearch.trim().toLowerCase();
      return (t.source || '').toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q);
    }
    return true;
  });

  const handleExcel = async () => {
    try { await exportAccountExcel(activeAcc, filteredTx); showToast('تم تجهيز ملف Excel'); }
    catch { showToast('تعذر تصدير Excel'); }
  };

  const handlePdf = async () => {
    try { await exportAccountPdf(activeAcc, stats, filteredTx); showToast('تم تجهيز ملف PDF'); }
    catch { showToast('تعذر تصدير PDF'); }
  };

  const handleWA = () => {
    const txt = `كشف حساب: ${activeAcc.name} (${activeAcc.currency})\nالدخل: ${fmt(stats.inc)}\nالخرج: ${fmt(stats.exp)}\nالصافي: ${fmt(stats.net)}`;
    const ph = (activeAcc.phone || "").replace(/[^0-9]/g, ""); window.open(ph ? `https://wa.me/${ph}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
  };

  return (
    <div className="account-detail-view">
      <div className="detail-topbar">
        <button type="button" className="back-btn" onClick={() => { setSelectedId(null); setReportAccountId(''); }}>← رجوع للحسابات</button>
        <div className="detail-actions">
          <button type="button" className="btn-sm btn-edit" onClick={() => onEditAccount(activeAcc)}>تعديل</button>
          <button type="button" className="btn-sm btn-del" onClick={() => onDeleteAccount(activeAcc.id)}>حذف</button>
        </div>
      </div>

      <div className="debt-actions-row">
        <button type="button" className="tile-btn debt-btn-for" onClick={() => onAddTxForAccount(activeAcc.id, 'income')}>+ تسجيل دخل</button>
        <button type="button" className="tile-btn debt-btn-on" onClick={() => onAddTxForAccount(activeAcc.id, 'expense')}>- تسجيل خرج</button>
      </div>

      <div ref={pdfRef} className="card">
        <h3 className="card-title">كشف حساب: {activeAcc.name}</h3>
        <div className="debt-meta">النوع: {activeAcc.type} | العملة: {activeAcc.currency}</div>
        <div className="kpi-row-3">
          <div className="kpi-box"><small>الدخل</small><strong className="txt-green">{fmt(stats.inc)}</strong></div>
          <div className="kpi-box"><small>الخرج</small><strong className="txt-red">{fmt(stats.exp)}</strong></div>
          <div className="kpi-box"><small>الصافي</small><strong>{fmt(stats.net)}</strong></div>
        </div>
        <div className="filter-row-2">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
        <input className="search-input" placeholder="بحث في عمليات الحساب..." value={txSearch} onChange={(e) => setTxSearch(e.target.value)} />
        {filteredTx.length === 0 ? <p className="empty-msg">لا توجد عمليات مسجلة.</p> : (
          <div className="tx-table-wrap">
            <table className="tx-table">
              <thead><tr><th>التاريخ</th><th>النوع</th><th>البيان</th><th>المبلغ</th><th>الرصيد</th><th>إجراء</th></tr></thead>
              <tbody>{filteredTx.map((t) => (
                <tr key={t.id}>
                  <td>{t.date}</td>
                  <td className={t.kind === 'income' ? 'txt-green' : 'txt-red'}>{t.kind === 'income' ? 'دخل' : 'خرج'}</td>
                  <td>{t.source || t.notes || '-'} {t.receiptImg && <button type="button" className="btn-sm btn-edit" onClick={() => onPreviewReceipt(t.receiptImg)}>🖼️</button>}</td>
                  <td>{fmt(t.amount)}</td>
                  <td>{fmt(t.runningBalance)}</td>
                  <td>
                    <button type="button" className="btn-sm btn-edit" onClick={() => onEditTx(t)}>✎</button>{' '}
                    <button type="button" className="btn-sm btn-del" onClick={() => onDeleteTx(t.id)}>✕</button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <div className="export-row-3">
        <button type="button" className="btn-sm btn-teal" onClick={handleExcel}>Excel</button>
        <button type="button" className="btn-sm btn-del" onClick={handlePdf}>PDF</button>
        <button type="button" className="btn-sm btn-wa" onClick={handleWA}>واتساب</button>
      </div>
    </div>
  );
}
