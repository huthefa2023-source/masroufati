import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useState, useEffect } from 'react';
import EditableDropdown from './components/EditableDropdown';
import ReportsView from './components/ReportsView';
import AboutView from './components/AboutView';
import DebtsView from './components/DebtsView';
import './App.css';

const DEFAULT_CURRENCIES = ['ريال يمني (YER)', 'ريال سعودي (SAR)', 'دولار (USD)', 'درهم (AED)'];

export default function App() {
  const [activeTab, setActiveTab] = useState('main');
  const [currencies, setCurrencies] = useState(() => JSON.parse(localStorage.getItem('masroufati_currencies_v1') || '["ريال يمني (YER)","ريال سعودي (SAR)","دولار أمريكي (USD)"]'));
  const [debts, setDebts] = useState(() => JSON.parse(localStorage.getItem('masroufati_debts_v1') || '[]'));
  const [activeModal, setActiveModal] = useState(null);

  const [accounts, setAccounts] = useState(() => {
    try { return JSON.parse(localStorage.getItem('masroufati_prod_accounts')) || []; } catch { return []; }
  });
  const [incomeSources, setIncomeSources] = useState(() => {
    try { return JSON.parse(localStorage.getItem('masroufati_prod_inc_src')) || ['راتب', 'مبيعات', 'حوالة', 'سداد دين']; } catch { return ['راتب', 'مبيعات', 'حوالة', 'سداد دين']; }
  });
  const [expenseSources, setExpenseSources] = useState(() => {
    try { return JSON.parse(localStorage.getItem('masroufati_prod_exp_src')) || ['مصاريف شخصية', 'إيجار', 'فواتير', 'سلفة / دين']; } catch { return ['مصاريف شخصية', 'إيجار', 'فواتير', 'سلفة / دين']; }
  });
  const [transactions, setTransactions] = useState(() => {
    try { return JSON.parse(localStorage.getItem('masroufati_prod_txs')) || []; } catch { return []; }
  });

  useEffect(() => { localStorage.setItem('masroufati_prod_accounts', JSON.stringify(accounts)); }, [accounts]);
  useEffect(() => { localStorage.setItem('masroufati_prod_inc_src', JSON.stringify(incomeSources)); }, [incomeSources]);
  useEffect(() => { localStorage.setItem('masroufati_prod_exp_src', JSON.stringify(expenseSources)); }, [expenseSources]);
  useEffect(() => { localStorage.setItem('masroufati_prod_txs', JSON.stringify(transactions)); }, [transactions]);

  const [toastMsg, setToastMsg] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null);
  const showToast = (msg) => { setToastMsg(msg); setTimeout(() => setToastMsg(''), 2500); };

  const [editingAccountId, setEditingAccountId] = useState(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('');
  const [accCurrency, setAccCurrency] = useState('ريال يمني (YER)');
  const [accPhone, setAccPhone] = useState('');

  const [editingTxId, setEditingTxId] = useState(null);
  const [txAccountName, setTxAccountName] = useState('');
  const [txSource, setTxSource] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [homeSearch, setHomeSearch] = useState('');
  const [reportAccountId, setReportAccountId] = useState('');

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === reportAccountId)) setReportAccountId(accounts[0].id);
  }, [accounts, reportAccountId]);
  const openNewAccountModal = () => { setEditingAccountId(null); setAccName(''); setAccType(''); setAccCurrency('ريال يمني (YER)'); setAccPhone(''); setActiveModal('account'); };
  const openEditAccountModal = (acc) => { setEditingAccountId(acc.id); setAccName(acc.name); setAccType(acc.type); setAccCurrency(acc.currency); setAccPhone(acc.phone || ''); setActiveTab('main'); setActiveModal('account'); };
  const openNewTxModal = (kind, presetAcc = '') => { setEditingTxId(null); setTxAccountName(presetAcc); setTxSource(''); setTxAmount(''); setTxNote(''); setTxDate(new Date().toISOString().slice(0, 10)); setActiveModal(kind); };
  const openEditTxModal = (tx) => {
    const acc = accounts.find((a) => a.id === tx.accountId);
    setEditingTxId(tx.id); setTxAccountName(acc ? acc.name : ''); setTxSource(tx.source); setTxAmount(String(tx.amount)); setTxNote(tx.note || ''); setTxDate(tx.date); setActiveTab('main'); setActiveModal(tx.kind);
  };

  const handleSaveAccount = (e) => {
    e.preventDefault();
    if (!accName.trim() || !accType.trim() || !accCurrency.trim()) return showToast('يرجى تعبئة الحقول المطلوبة');
    if (editingAccountId) {
      setAccounts(accounts.map((a) => a.id === editingAccountId ? { ...a, name: accName.trim(), type: accType.trim(), currency: accCurrency.trim(), phone: accPhone.trim() } : a));
      showToast('تم تعديل الحساب');
    } else {
      const newAcc = { id: Date.now().toString(), name: accName.trim(), type: accType.trim(), currency: accCurrency.trim(), phone: accPhone.trim() };
      setAccounts([...accounts, newAcc]); setReportAccountId(newAcc.id); showToast('تم إضافة الحساب');
    }
    setEditingAccountId(null); setActiveModal(null);
  };

  const handleSaveTransaction = (e, kind) => {
    e.preventDefault();
    const cleanAcc = txAccountName.trim(), cleanSrc = txSource.trim(), num = parseFloat(txAmount);
    if (!cleanAcc || !cleanSrc || isNaN(num) || num <= 0) return showToast('يرجى إدخال بيانات صحيحة');
    let targetAcc = accounts.find((a) => a.name.toLowerCase() === cleanAcc.toLowerCase());
    if (!targetAcc) {
      targetAcc = { id: Date.now().toString(), name: cleanAcc, type: 'عام', currency: 'ريال يمني (YER)', phone: '' };
      setAccounts((prev) => [...prev, targetAcc]);
    }
    if (kind === 'income' && !incomeSources.includes(cleanSrc)) setIncomeSources([...incomeSources, cleanSrc]);
    if (kind === 'expense' && !expenseSources.includes(cleanSrc)) setExpenseSources([...expenseSources, cleanSrc]);
    if (editingTxId) {
      setTransactions(transactions.map((t) => t.id === editingTxId ? { ...t, accountId: targetAcc.id, kind, source: cleanSrc, amount: num, note: txNote.trim(), date: txDate } : t));
      showToast('تم تعديل العملية');
    } else {
      setTransactions((prev) => [...prev, { id: (Date.now() + 1).toString(), accountId: targetAcc.id, kind, source: cleanSrc, amount: num, note: txNote.trim(), date: txDate }]);
      showToast('تم الحفظ بنجاح');
    }
    setReportAccountId(targetAcc.id); setEditingTxId(null); setActiveModal(null);
  };

  const getAccountStats = (accId, from = '', to = '', query = '') => {
    let list = transactions.filter((t) => t.accountId === accId);
    if (from) list = list.filter((t) => t.date >= from);
    if (to) list = list.filter((t) => t.date <= to);
    if (query.trim()) { const q = query.trim().toLowerCase(); list = list.filter((t) => t.source.toLowerCase().includes(q) || (t.note && t.note.toLowerCase().includes(q)) || String(t.amount).includes(q)); }
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id));
    let running = 0;
    const withBalance = sorted.map((t) => { running += t.kind === 'income' ? t.amount : -t.amount; return { ...t, runningBalance: running }; });
    const inc = sorted.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = sorted.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    return { count: sorted.length, inc, exp, net: inc - exp, list: withBalance };
  };
  useEffect(() => {
    localStorage.setItem('masroufati_debts_v1', JSON.stringify(debts));
  }, [debts]);

  const openAddTxForAccount = (accId, kind) => {
    const acc = accounts.find((a) => a.id === accId);
    if (!acc) return;
    setEditingTxId(null);
    setTxKind(kind);
    setTxAccountName(acc.name);
    setTxSource('');
    setTxAmount('');
    setTxNotes('');
    setActiveTab('main');
    setActiveModal('tx');
  };

  const exportBackup = async () => {
    try {
      const jsonStr = JSON.stringify({ accounts, debts, incomeSources, expenseSources, transactions }, null, 2);
      const fileName = `masroufati_backup_${new Date().toISOString().slice(0, 10)}.json`;
      if (Capacitor.isNativePlatform()) {
        const base64 = btoa(unescape(encodeURIComponent(jsonStr)));
        const res = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
        await Share.share({ title: 'نسخة احتياطية - مصروفاتي', url: res.uri });
        showToast('اختر مكان حفظ أو مشاركة النسخة الاحتياطية');
      } else {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
        showToast('تم حفظ النسخة الاحتياطية');
      }
    } catch { showToast('تعذر تصدير النسخة'); }
  };

  const importBackup = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result);
        if (Array.isArray(d.accounts)) setAccounts(d.accounts);
        if (Array.isArray(d.incomeSources)) setIncomeSources(d.incomeSources);
        if (Array.isArray(d.expenseSources)) setExpenseSources(d.expenseSources);
        if (Array.isArray(d.transactions)) setTransactions(d.transactions);
        if (Array.isArray(d.debts)) setDebts(d.debts);
        showToast('تم استعادة النسخة');
      } catch { showToast('ملف غير صالح'); }
    };
    reader.readAsText(file); e.target.value = '';
  };

  const filteredAccounts = accounts.filter((a) => a.name.toLowerCase().includes(homeSearch.toLowerCase()) || a.type.toLowerCase().includes(homeSearch.toLowerCase()));
  const matchedTxAcc = accounts.find((a) => a.name.toLowerCase() === txAccountName.trim().toLowerCase());

  return (
    <div className="app-shell" dir="rtl">
      <header className="top-appbar no-print">
        <div className="top-appbar-inner">
          <div className="brand">
            <div className="brand-logo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><rect x="2.5" y="5" width="19" height="14" rx="3.5" stroke="#ffffff" strokeWidth="2" /><path d="M15 12h6.5v3.5H15a1.75 1.75 0 0 1 0-3.5z" fill="#5eead4" /></svg></div>
            <div className="brand-text"><h1>مصروفاتي</h1><span>إدارة الدخل والخرج والحسابات</span></div>
          </div>
          <div className="top-actions">
            <button type="button" className="icon-pill" onClick={exportBackup}>حفظ نسخة</button>
            <label className="icon-pill">استعادة<input type="file" accept=".json,application/json,text/plain,*/*" onChange={importBackup} hidden /></label>
          </div>
        </div>
      </header>
      {toastMsg && <div className="toast show no-print">{toastMsg}</div>}
      {confirmDialog && (
        <div className="confirm-overlay no-print"><div className="confirm-box"><p>{confirmDialog.message}</p><div className="confirm-actions"><button type="button" className="btn-confirm-yes" onClick={confirmDialog.onConfirm}>نعم</button><button type="button" className="btn-confirm-no" onClick={() => setConfirmDialog(null)}>إلغاء</button></div></div></div>
      )}
      <div className="app-content">
        {activeTab === 'main' && (
          <main className="main-view">
            {!activeModal ? (
              <>
                <div className="summary-strip">
                  <div className="summary-pill"><span>الحسابات</span><strong>{accounts.length}</strong></div>
                  <div className="summary-pill"><span>العمليات</span><strong>{transactions.length}</strong></div>
                </div>
                <div className="quick-tiles">
                  <button className="tile-btn tile-income" onClick={() => openNewTxModal('income')}><div className="tile-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg></div><span>تسجيل دخل</span></button>
                  <button className="tile-btn tile-expense" onClick={() => openNewTxModal('expense')}><div className="tile-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg></div><span>تسجيل خرج</span></button>
                  <button className="tile-btn tile-account" onClick={openNewAccountModal}><div className="tile-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg></div><span>إضافة حساب</span></button>
                </div>
                <section className="card">
                  <div className="ledger-header"><div className="ledger-title-row"><h3>دفتر الحسابات</h3><span className="count-pill">{accounts.length}</span></div><input type="text" className="search-input" placeholder="ابحث باسم الحساب أو النوع..." value={homeSearch} onChange={(e) => setHomeSearch(e.target.value)} /></div>
                  {filteredAccounts.length === 0 ? <div className="empty-state"><p>لا توجد حسابات بعد.</p><small>اضغط على "إضافة حساب" للبدء.</small></div> : (
                    <div className="ledger-list">
                      {filteredAccounts.map((acc) => {
                        const st = getAccountStats(acc.id);
                        return (
                          <div key={acc.id} className="ledger-item">
                            <div className="ledger-info" onClick={() => { setReportAccountId(acc.id); setActiveTab('reports'); }}>
                              <div className="ledger-name-row"><strong>{acc.name}</strong><span className="badge">{acc.type}</span></div>
                              <div className="ledger-sub"><span>{acc.currency}</span><span>•</span><span>{st.count} عمليات</span><span>•</span><span className={st.net >= 0 ? 'txt-green' : 'txt-red'}>{st.net > 0 ? 'له' : st.net < 0 ? 'عليه' : 'متوازن'}: {Math.abs(st.net).toLocaleString()}</span></div>
                            </div>
                            <div className="ledger-quick-actions">
                              <button type="button" className="quick-btn q-inc" onClick={() => openNewTxModal('income', acc.name)}>+ دخل</button>
                              <button type="button" className="quick-btn q-exp" onClick={() => openNewTxModal('expense', acc.name)}>- خرج</button>
                              <button type="button" className="quick-btn q-rep" onClick={() => { setReportAccountId(acc.id); setActiveTab('reports'); }}>التقرير</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            ) : (
              <div className="modal-screen">
                <button className="back-btn" onClick={() => { setActiveModal(null); setEditingAccountId(null); setEditingTxId(null); }}>← رجوع</button>
                {activeModal === 'account' ? (
                  <form className="card form-card" onSubmit={handleSaveAccount}>
                    <h2>{editingAccountId ? 'تعديل الحساب' : 'إضافة حساب جديد'}</h2>
                    <label>اسم الحساب / صاحبه</label><input type="text" placeholder="مثال: الصندوق الرئيسي، بقالة النور..." value={accName} onChange={(e) => setAccName(e.target.value)} required />
                    <label>نوع الحساب</label><input type="text" placeholder="اكتب النوع يدوياً (مثلاً: شخصي، عميل)..." value={accType} onChange={(e) => setAccType(e.target.value)} required />
                    <EditableDropdown label="العملة" value={accCurrency} onChange={setAccCurrency} options={DEFAULT_CURRENCIES} placeholder="اختر أو اكتب العملة..." required />
                    <label>الهاتف (اختياري)</label><input type="tel" placeholder="مثال: 967770000000" value={accPhone} onChange={(e) => setAccPhone(e.target.value)} />
                    <button type="submit" className="btn-submit account-btn">حفظ الحساب</button>
                  </form>
                ) : (
                  <form className="card form-card" onSubmit={(e) => handleSaveTransaction(e, activeModal)}>
                    <h2>{editingTxId ? 'تعديل العملية' : activeModal === 'income' ? 'تسجيل عملية دخل' : 'تسجيل عملية خرج'}</h2>
                    <EditableDropdown label="اسم الحساب" value={txAccountName} onChange={setTxAccountName} options={accounts.map((a) => a.name)} placeholder="اكتب اسم الحساب أو اختره..." required />
                    <EditableDropdown label={activeModal === 'income' ? 'مصدر الدخل' : 'مصدر الخرج'} value={txSource} onChange={setTxSource} options={activeModal === 'income' ? incomeSources : expenseSources} placeholder="اختر من المقترحات أو اكتب مصدراً جديداً..." required />
                    <label>المبلغ {matchedTxAcc ? `(${matchedTxAcc.currency})` : ''}</label><input type="number" step="any" placeholder="0.00" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required />
                    <label>التاريخ</label><input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required />
                    <label>ملاحظات (اختياري)</label><input type="text" placeholder="تفاصيل إضافية..." value={txNote} onChange={(e) => setTxNote(e.target.value)} />
                    <button type="submit" className={`btn-submit ${activeModal === 'income' ? 'income-btn' : 'expense-btn'}`}>حفظ</button>
                  </form>
                )}
              </div>
            )}
          </main>
        )}
        {activeTab === 'reports' && <ReportsView accounts={accounts} reportAccountId={reportAccountId} setReportAccountId={setReportAccountId} onEditAccount={openEditAccountModal} onDeleteAccount={(id) => setConfirmDialog({ message: 'حذف الحساب وكل عملياته؟', onConfirm: () => { const rem = accounts.filter((a) => a.id !== id); setAccounts(rem); setTransactions(transactions.filter((t) => t.accountId !== id)); setReportAccountId(rem[0]?.id || ''); setConfirmDialog(null); showToast('تم الحذف'); } })} onEditTx={openEditTxModal} onAddTxForAccount={openAddTxForAccount} onDeleteTx={(id) => setConfirmDialog({ message: 'حذف هذه العملية؟', onConfirm: () => { setTransactions(transactions.filter((t) => t.id !== id)); setConfirmDialog(null); showToast('تم الحذف'); } })} showToast={showToast} getAccountStats={getAccountStats} />}
        {activeTab === 'debts' && <DebtsView debts={debts} setDebts={setDebts} currencies={currencies} setCurrencies={setCurrencies} />}
        {activeTab === 'about' && <AboutView />}
      </div>
      <nav className="bottom-nav no-print">
        <button className={activeTab === 'main' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('main'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg><span>الرئيسية</span></button>
        <button className={activeTab === 'debts' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('debts'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg><span>الديون</span></button>
        <button className={activeTab === 'reports' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('reports'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg><span>الحسابات</span></button>
        <button className={activeTab === 'about' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('about'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><span>حول النظام</span></button>
      </nav>
    </div>
  );
}
