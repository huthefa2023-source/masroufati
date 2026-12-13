import { useState } from 'react';
import * as XLSX from 'xlsx';

export default function ReportsView({
  accounts, reportAccountId, setReportAccountId,
  onEditAccount, onDeleteAccount, onEditTx, onDeleteTx,
  showToast, getAccountStats,
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reportSearch, setReportSearch] = useState('');

  if (accounts.length === 0) {
    return (
      <main className="reports-view">
        <div className="card empty-state"><p>لا توجد حسابات مضافة بعد.</p></div>
      </main>
    );
  }

  const currencyTotals = accounts.reduce((map, acc) => {
    if (!map[acc.currency]) map[acc.currency] = { inc: 0, exp: 0, net: 0, count: 0 };
    const st = getAccountStats(acc.id);
    map[acc.currency].inc += st.inc; map[acc.currency].exp += st.exp;
    map[acc.currency].net += st.net; map[acc.currency].count += 1;
    return map;
  }, {});

  const selectedAccount = accounts.find((a) => a.id === reportAccountId) || accounts[0];
  const stats = getAccountStats(selectedAccount.id, dateFrom, dateTo, reportSearch);

  const exportToExcel = () => {
    const rows = stats.list.map((t) => ({
      التاريخ: t.date, النوع: t.kind === 'income' ? 'دخل' : 'خرج',
      المصدر: t.source, المبلغ: t.amount, الرصيد: t.runningBalance,
      العملة: selectedAccount.currency, ملاحظات: t.note || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'كشف حساب');
    XLSX.writeFile(wb, `كشف_حساب_${selectedAccount.name}.xlsx`);
    showToast('تم تصدير ملف Excel');
  };

  const shareWhatsApp = () => {
    const stText = stats.net > 0 ? 'له' : stats.net < 0 ? 'عليه' : 'متوازن';
    const msg = `*كشف حساب: ${selectedAccount.name}*\nالدخل: ${stats.inc}\nالخرج: ${stats.exp}\nالصافي (${stText}): ${Math.abs(stats.net)} ${selectedAccount.currency}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };
  return (
    <main className="reports-view">
      <section className="no-print">
        <h3 className="section-title">الداشبورد العام (ملخص حسب العملة)</h3>
        <div className="currency-grid">
          {Object.entries(currencyTotals).map(([curr, tot]) => (
            <div key={curr} className="card currency-card">
              <div className="curr-head"><strong>{curr}</strong><span className="badge">{tot.count} حسابات</span></div>
              <div className="curr-row"><span className="txt-green">دخل: {tot.inc.toLocaleString()}</span><span className="txt-red">خرج: {tot.exp.toLocaleString()}</span></div>
              <div className="curr-net">الصافي: <strong>{tot.net.toLocaleString()}</strong></div>
            </div>
          ))}
        </div>
      </section>

      <div className="card report-selector no-print">
        <div className="selector-head">
          <label>تحديد الحساب:</label>
          <div className="acc-header-btns">
            <button type="button" className="btn-edit-acc" onClick={() => onEditAccount(selectedAccount)}>تعديل</button>
            <button type="button" className="btn-del-acc" onClick={() => onDeleteAccount(selectedAccount.id)}>حذف</button>
          </div>
        </div>
        <select value={selectedAccount.id} onChange={(e) => setReportAccountId(e.target.value)}>
          {accounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.name} ({acc.type}) - {acc.currency}</option>)}
        </select>
        <div className="filters-row">
          <div><small>من تاريخ</small><input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
          <div><small>إلى تاريخ</small><input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
        </div>
        <input type="text" className="search-input" placeholder="بحث في العمليات..." value={reportSearch} onChange={(e) => setReportSearch(e.target.value)} />
      </div>

      <div className="printable-report">
        <div className="card report-header-card">
          <h2>كشف حساب: {selectedAccount.name}</h2>
          <p className="meta-line">النوع: <strong>{selectedAccount.type}</strong> | العملة: <strong>{selectedAccount.currency}</strong></p>
          <div className="dashboard-cards">
            <div className="dash-card income-card"><span>الدخل</span><strong>{stats.inc.toLocaleString()}</strong></div>
            <div className="dash-card expense-card"><span>الخرج</span><strong>{stats.exp.toLocaleString()}</strong></div>
            <div className="dash-card balance-card"><span>الصافي ({stats.net > 0 ? 'له' : stats.net < 0 ? 'عليه' : 'متوازن'})</span><strong>{Math.abs(stats.net).toLocaleString()}</strong></div>
          </div>
        </div>

        <div className="card">
          <h3>جدول العمليات ({stats.list.length})</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>التاريخ</th><th>النوع</th><th>المصدر</th><th>المبلغ</th><th>الرصيد</th><th className="no-print">إجراء</th></tr></thead>
              <tbody>
                {stats.list.map((t) => (
                  <tr key={t.id}>
                    <td>{t.date}</td>
                    <td className={t.kind === 'income' ? 'txt-green' : 'txt-red'}>{t.kind === 'income' ? 'دخل' : 'خرج'}</td>
                    <td>{t.source}</td><td>{t.amount.toLocaleString()}</td>
                    <td className={t.runningBalance >= 0 ? 'txt-green' : 'txt-red'}>{t.runningBalance.toLocaleString()}</td>
                    <td className="no-print action-cell">
                      <button type="button" className="btn-edit" onClick={() => onEditTx(t)}>✎</button>
                      <button type="button" className="btn-del" onClick={() => onDeleteTx(t.id)}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card export-footer no-print">
          <div className="export-buttons">
            <button type="button" className="btn-export excel" onClick={exportToExcel}>Excel</button>
            <button type="button" className="btn-export pdf" onClick={() => window.print()}>PDF</button>
            <button type="button" className="btn-export wa" onClick={shareWhatsApp}>واتساب</button>
          </div>
        </div>
      </div>
    </main>
  );
}
