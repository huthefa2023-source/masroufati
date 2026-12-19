import { useState, useMemo } from 'react';
import { exportAccountExcel, exportAccountPdf } from '../utils/nativeExport';
import AnalyticsCard from './AnalyticsCard';
import { showInterstitialSmart } from '../utils/admobHelper';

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
  const [selectedTx, setSelectedTx] = useState(null);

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
        <AnalyticsCard accounts={accounts} transactions={transactions} currency={heroCurrency || accounts[0]?.currency || 'ريال يمني (YER)'} />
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
          <input className="search-input" placeholder="ابحث باسم الحساب..." value={accSearch} onChange={(e) => setAccSearch(e.target.value)} />
          {list.length === 0 ? <p className="empty-msg">لا توجد حسابات مطابقة.</p> : (
            <div className="acc-grid">
              {list.map((acc) => {
                const st = getAccountStats(acc.id);
                return (
                  <div key={acc.id} className="acc-item-card" onClick={() => { setSelectedId(acc.id); setReportAccountId(acc.id); }}>
                    <div className="acc-item-top"><strong>{acc.name}</strong><span className="muted">{acc.currency}</span></div>
                    <div className="acc-item-stats">
                      <span className="txt-green">دخل: {fmt(st.inc)}</span>
                      <span className="txt-red">خرج: {fmt(st.exp)}</span>
                      <strong className={st.net >= 0 ? 'txt-green' : 'txt-red'}>{st.net >= 0 ? `+${fmt(st.net)}` : fmt(st.net)}</strong>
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
    try { await exportAccountExcel(activeAcc, filteredTx); showToast('تم تجهيز ملف Excel'); showInterstitialSmart(); }
    catch { showToast('تعذر تصدير Excel'); }
  };
  const handlePdf = async () => {
    try { await exportAccountPdf(activeAcc, stats, filteredTx); showToast('تم تجهيز ملف PDF'); showInterstitialSmart(); }
    catch { showToast('تعذر تصدير PDF'); }
  };
  const handleWA = () => {
    const txt = `كشف حساب: ${activeAcc.name} (${activeAcc.currency})\nالدخل: ${fmt(stats.inc)}\nالخرج: ${fmt(stats.exp)}\nالصافي: ${fmt(stats.net)}`;
    const ph = (activeAcc.phone || '').replace(/[^0-9]/g, '');
    window.open(ph ? `https://wa.me/${ph}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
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

      <div className="card">
        <h3 className="card-title">{activeAcc.name} <small className="muted">({activeAcc.currency})</small></h3>
        <div className="kpi-row-3">
          <div className="kpi-box"><small>الدخل</small><strong className="txt-green">{fmt(stats.inc)}</strong></div>
          <div className="kpi-box"><small>الخرج</small><strong className="txt-red">{fmt(stats.exp)}</strong></div>
          <div className="kpi-box"><small>الصافي</small><strong className={stats.net < 0 ? 'txt-red' : 'txt-green'}>{fmt(stats.net)}</strong></div>
        </div>
        <div className="filter-row-2">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
        <input className="tx-search-box" placeholder="ابحث باسم العملية أو الملاحظة..." value={txSearch} onChange={(e) => setTxSearch(e.target.value)} />
      </div>

      <div className="tx-card-list">
        {filteredTx.length === 0 ? <div className="card"><p className="empty-msg">لا توجد عمليات مسجلة.</p></div> : filteredTx.map((t) => {
          const isInc = t.kind === 'income';
          return (
            <div key={t.id} className="tx-card-item" onClick={() => setSelectedTx(t)}>
              <div className="tx-card-right">
                <div className={`tx-icon-badge ${isInc ? 'tx-ic-in' : 'tx-ic-out'}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>
                  </svg>
                </div>
                <div>
                  <strong className="tx-card-title">{t.source || (isInc ? 'عملية دخل' : 'عملية خرج')} ({isInc ? 'دخل' : 'خرج'})</strong>
                  <div className="tx-card-sub">{activeAcc.name}</div>
                  <div className="tx-card-date">{t.date}</div>
                </div>
              </div>
              <div className={`tx-card-amt ${isInc ? 'txt-green' : 'txt-red'}`}>
                {isInc ? '+' : '-'}{fmt(t.amount)} <small>{activeAcc.currency}</small>
              </div>
            </div>
          );
        })}
      </div>

      <div className="export-row-3">
        <button type="button" className="btn-sm btn-teal" onClick={handleExcel}>Excel</button>
        <button type="button" className="btn-sm btn-pdf-solid" onClick={handlePdf}>PDF</button>
        <button type="button" className="btn-sm btn-wa" onClick={handleWA}>واتساب</button>
      </div>

      {selectedTx && (
        <div className="sheet-overlay no-print" onClick={() => setSelectedTx(null)}>
          <div className="sheet-box" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-hdr">
              <div className="tx-card-right">
                <div className={`tx-icon-badge ${selectedTx.kind === 'income' ? 'tx-ic-in' : 'tx-ic-out'}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>
                  </svg>
                </div>
                <h3>{selectedTx.kind === 'income' ? 'تفاصيل الدخل' : 'تفاصيل الخرج'}</h3>
              </div>
              <strong className={`sheet-amt ${selectedTx.kind === 'income' ? 'txt-green' : 'txt-red'}`}>
                {fmt(selectedTx.amount)} <small>{activeAcc.currency}</small>
              </strong>
            </div>
            <div className="sheet-body">
              <p><span>اسم العملية:</span> <b>{selectedTx.source || '-'}</b></p>
              <p><span>الحساب:</span> <b>{activeAcc.name}</b></p>
              <p><span>تاريخ العملية:</span> <b>{selectedTx.date}</b></p>
              <p><span>الرصيد بعد العملية:</span> <b className={selectedTx.runningBalance < 0 ? 'txt-red' : 'txt-green'}>{fmt(selectedTx.runningBalance)}</b></p>
              <p><span>الملاحظة:</span> <b>{selectedTx.notes || 'لا توجد ملاحظة'}</b></p>
              {selectedTx.receiptImg && (
                <button type="button" className="btn-sm btn-edit" style={{ marginTop: 6 }} onClick={() => onPreviewReceipt(selectedTx.receiptImg)}>عرض صورة الفاتورة</button>
              )}
            </div>
            <div className="sheet-actions">
              <button type="button" className="sheet-btn-edit" onClick={() => { const t = selectedTx; setSelectedTx(null); onEditTx(t); }}>✎ تعديل العملية</button>
              <button type="button" className="sheet-btn-del" onClick={() => { const id = selectedTx.id; setSelectedTx(null); onDeleteTx(id); }}>🗑 حذف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
