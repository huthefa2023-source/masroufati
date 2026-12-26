import { useState, useEffect, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import EditableDropdown from './components/EditableDropdown';
import ReportsView from './components/ReportsView';
import DebtsView from './components/DebtsView';
import AboutView from './components/AboutView';
import { pickPhoneFromContacts } from './utils/contactPicker';
import ErrorBoundary from './components/ErrorBoundary';
import BackupAlertModal from './components/BackupAlertModal';
import LockScreen from './components/LockScreen';
import { hashPin } from './utils/securityAndNotify';
import { uid, safeParseLS, getAccountStats as calcAccStats, calcHeroStats, validateBackupPayload, utf8ToBase64 } from './utils/ledgerCore';
import { compressReceiptImage } from './utils/imageHelper';
import { initAdsAndBanner } from './utils/admobHelper';
import { loadOrMigrateSqlite, saveAccountsSql, saveTransactionsSql, saveDebtsSql, saveKvSql } from './utils/sqliteStore';
import './App.css';

const DEFAULT_CURRENCIES = ['ريال يمني (YER)', 'ريال سعودي (SAR)', 'دولار أمريكي (USD)', 'درهم إماراتي (AED)', 'جنيه مصري (EGP)'];
const ACCOUNT_TYPES = ['شخصي', 'تجاري / عمل', 'منزلي', 'صندوق / محفظة', 'عميل / مورد', 'أخرى'];
const todayStr = () => new Date().toISOString().split('T')[0];
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function App() {
  const [accounts, setAccounts] = useState(() => safeParseLS('masroufati_accounts_v1', []));
  const [transactions, setTransactions] = useState(() => safeParseLS('masroufati_tx_v1', []));
  const [debts, setDebts] = useState(() => safeParseLS('masroufati_debts_v1', []));
  const [currencies, setCurrencies] = useState(() => JSON.parse(localStorage.getItem('masroufati_currencies_v1') || JSON.stringify(DEFAULT_CURRENCIES)));
  const [incomeSources, setIncomeSources] = useState(() => JSON.parse(localStorage.getItem('masroufati_inc_src_v1') || '["راتب","مبيعات","تحويل","أرباح"]'));
  const [expenseSources, setExpenseSources] = useState(() => JSON.parse(localStorage.getItem('masroufati_exp_src_v1') || '["مقاضي","مواصلات","إيجار","فواتير","أخرى"]'));

  const [activeTab, setActiveTab] = useState('main');
  const [activeModal, setActiveModal] = useState(null);
  const [reportAccountId, setReportAccountId] = useState('');
  const [heroCurrency, setHeroCurrency] = useState(currencies[0]);
  const [toastMsg, setToastMsg] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [authData, setAuthData] = useState(() => safeParseLS('masroufati_auth_v1', null));
  const [locked, setLocked] = useState(true);
  const [editUser, setEditUser] = useState(() => safeParseLS('masroufati_auth_v1', null)?.username || '');
  const [editPass, setEditPass] = useState('');
  const [showBackupAlert, setShowBackupAlert] = useState(() => localStorage.getItem('masroufati_hide_backup_alert') !== '1');

  const [editingTxId, setEditingTxId] = useState(null);
  const [txKind, setTxKind] = useState('expense');
  const [txAccountName, setTxAccountName] = useState('');
  const [txSource, setTxSource] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(todayStr());
  const [txNotes, setTxNotes] = useState('');
  const [txReceipt, setTxReceipt] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState('');
  const [budgets, setBudgets] = useState(() => safeParseLS('masroufati_budgets_v1', {}));
  const [budgetInput, setBudgetInput] = useState('');
  const [recurring, setRecurring] = useState(() => safeParseLS('masroufati_recurring_v1', []));
  const [recTitle, setRecTitle] = useState('');
  const [recAmt, setRecAmt] = useState('');
  const [recKind, setRecKind] = useState('expense');
  const [dbReady, setDbReady] = useState(false);

  const [editingAccId, setEditingAccId] = useState(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('شخصي');
  const [accCurrency, setAccCurrency] = useState(currencies[0]);
  const [accPhone, setAccPhone] = useState('');

  
    useEffect(() => {
    loadOrMigrateSqlite({ accounts, transactions, debts, budgets, recurring }).then((res) => {
      if (res) {
        if (res.accounts) setAccounts(res.accounts);
        if (res.transactions) setTransactions(res.transactions);
        if (res.debts) setDebts(res.debts);
        if (res.budgets) setBudgets(res.budgets);
        if (res.recurring) setRecurring(res.recurring);
      }
      setDbReady(true);
    }).catch(() => setDbReady(true));
  }, []);
  useEffect(() => { localStorage.setItem('masroufati_accounts_v1', JSON.stringify(accounts)); if (dbReady) saveAccountsSql(accounts); }, [accounts]);
  useEffect(() => { localStorage.setItem('masroufati_tx_v1', JSON.stringify(transactions)); if (dbReady) saveTransactionsSql(transactions); }, [transactions]);
  useEffect(() => { localStorage.setItem('masroufati_debts_v1', JSON.stringify(debts)); if (dbReady) saveDebtsSql(debts); }, [debts]);
  useEffect(() => { localStorage.setItem('masroufati_currencies_v1', JSON.stringify(currencies)); }, [currencies]);
  useEffect(() => { localStorage.setItem('masroufati_inc_src_v1', JSON.stringify(incomeSources)); }, [incomeSources]);
  useEffect(() => { localStorage.setItem('masroufati_exp_src_v1', JSON.stringify(expenseSources)); }, [expenseSources]);

  const showToast = (msg) => { setToastMsg(msg); setTimeout(() => setToastMsg(''), 2600); };

  const getAccountStats = (accountId) => {
    const list = transactions.filter((t) => t.accountId === accountId).sort((a, b) => a.date.localeCompare(b.date));
    let run = 0;
    const withBal = list.map((t) => { run += t.kind === 'income' ? t.amount : -t.amount; return { ...t, runningBalance: run }; });
    const inc = list.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    return { count: list.length, inc, exp, net: inc - exp, list: withBal };
  };

  const heroStats = useMemo(() => {
    const ids = new Set(accounts.filter((a) => a.currency === heroCurrency).map((a) => a.id));
    const list = transactions.filter((t) => ids.has(t.accountId));
    const inc = list.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    return { inc, exp, net: inc - exp };
  }, [accounts, transactions, heroCurrency]);

  const exportBackup = async () => {
    try {
      const jsonStr = JSON.stringify({ accounts, debts, incomeSources, expenseSources, transactions }, null, 2);
      const fileName = `masroufati_backup_${todayStr()}.json`;
      if (Capacitor.isNativePlatform()) {
        const b64 = utf8ToBase64(jsonStr);
        const res = await Filesystem.writeFile({ path: fileName, data: b64, directory: Directory.Cache });
        await Share.share({ title: 'نسخة احتياطية - صرفيتك', url: res.uri });
        showToast('اختر مكان حفظ أو مشاركة النسخة');
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([jsonStr], { type: 'application/json' }));
        a.download = fileName; a.click();
        showToast('تم حفظ النسخة الاحتياطية');
      }
    } catch { showToast('تعذر تصدير النسخة'); }
  };

  const importBackup = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const res = validateBackupPayload(JSON.parse(ev.target.result));
        if (!res.ok) return showToast(res.error);
        setConfirmDialog({
          message: 'سيتم استبدال البيانات الحالية بالنسخة المختارة، هل أنت متأكد؟',
          onConfirm: () => {
            if (res.accounts) setAccounts(res.accounts);
            if (res.transactions) setTransactions(res.transactions);
            if (res.debts) setDebts(res.debts);
            if (res.incomeSources) setIncomeSources(res.incomeSources);
            if (res.expenseSources) setExpenseSources(res.expenseSources);
            setConfirmDialog(null); showToast('تم استعادة النسخة بنجاح');
          }
        });
      } catch { showToast('ملف غير صالح'); }
    };
    reader.readAsText(file); e.target.value = '';
  };

  const openNewTxModal = (kind) => {
    setEditingTxId(null); setTxKind(kind); setTxAccountName(accounts[0]?.name || '');
    setTxSource(''); setTxAmount(''); setTxDate(todayStr()); setTxNotes(''); setTxReceipt(''); setActiveModal('tx');
  };

  const openAddTxForAccount = (accId, kind) => {
    const acc = accounts.find((a) => a.id === accId); if (!acc) return;
    setEditingTxId(null); setTxKind(kind); setTxAccountName(acc.name);
    setTxSource(''); setTxAmount(''); setTxDate(todayStr()); setTxNotes('');
    setActiveTab('main'); setActiveModal('tx');
  };

  const openEditTxModal = (t) => {
    const acc = accounts.find((a) => a.id === t.accountId);
    setEditingTxId(t.id); setTxKind(t.kind); setTxAccountName(acc?.name || '');
    setTxSource(t.source || ''); setTxAmount(String(t.amount)); setTxDate(t.date); setTxNotes(t.notes || ''); setTxReceipt(t.receiptImg || '');
    setActiveTab('main'); setActiveModal('tx');
  };

  const openNewAccountModal = () => {
    setEditingAccId(null); setAccName(''); setAccType('شخصي'); setAccCurrency(heroCurrency); setAccPhone(''); setActiveModal('account');
  };

  const openEditAccountModal = (acc) => {
    setEditingAccId(acc.id); setAccName(acc.name); setAccType(acc.type || 'شخصي'); setAccCurrency(acc.currency); setAccPhone(acc.phone || ''); setActiveModal('account');
  };

  const saveTx = (e) => {
    e.preventDefault();
    const amt = parseFloat(txAmount);
    if (!txAccountName.trim() || isNaN(amt) || amt <= 0) return showToast('أدخل الحساب والمبلغ');
    let acc = accounts.find((a) => a.name.toLowerCase() === txAccountName.trim().toLowerCase());
    if (!acc) {
      acc = { id: uid(), name: txAccountName.trim(), type: 'شخصي', currency: heroCurrency, phone: '' };
      setAccounts([...accounts, acc]);
    }
    if (txSource.trim()) {
      if (txKind === 'income' && !incomeSources.includes(txSource.trim())) setIncomeSources([...incomeSources, txSource.trim()]);
      if (txKind === 'expense' && !expenseSources.includes(txSource.trim())) setExpenseSources([...expenseSources, txSource.trim()]);
    }
    if (editingTxId) {
      setTransactions(transactions.map((t) => t.id === editingTxId ? { ...t, accountId: acc.id, kind: txKind, source: txSource.trim(), amount: amt, date: txDate, notes: txNotes, receiptImg: txReceipt } : t));
    } else {
      setTransactions([{ id: uid(), accountId: acc.id, kind: txKind, source: txSource.trim(), amount: amt, date: txDate, notes: txNotes, receiptImg: txReceipt }, ...transactions]);
    }
    setActiveModal(null); showToast('تم الحفظ');
  };

  const saveAccount = (e) => {
    e.preventDefault();
    if (!accName.trim()) return showToast('أدخل اسم الحساب');
    if (editingAccId) {
      setAccounts(accounts.map((a) => a.id === editingAccId ? { ...a, name: accName.trim(), type: accType, currency: accCurrency, phone: accPhone } : a));
    } else {
      setAccounts([{ id: uid(), name: accName.trim(), type: accType, currency: accCurrency, phone: accPhone }, ...accounts]);
      setHeroCurrency(accCurrency);
    }
    setActiveModal(null); showToast('تم حفظ الحساب');
  };

  const usedCurrencies = [...new Set([heroCurrency, ...accounts.map((a) => a.currency)])];

  return (
    <ErrorBoundary><ErrorBoundary>{locked && <LockScreen authData={authData} onSaveAuth={(d) => { setAuthData(d); setEditUser(d.username); }} onUnlock={() => { setLocked(false); initAdsAndBanner(); }} />}<div className="app-shell" dir="rtl">
      <header className="top-appbar no-print">
        <div className="top-appbar-inner">
          <div className="brand">
            <div className="brand-logo">ص</div>
            <div className="brand-text"><h1>صرفيتك</h1><span>محاسبة شخصية • محلي آمن</span></div>
          </div>
          <div className="icon-pill">SQLite ✓</div>
        </div>
      </header>
      {toastMsg && <div className="toast show no-print">{toastMsg}</div>}
      <BackupAlertModal open={showBackupAlert} onBackup={exportBackup} onClose={() => setShowBackupAlert(false)} />
      {previewReceipt && <div className="confirm-overlay no-print" onClick={() => setPreviewReceipt("")}><div className="confirm-box"><img src={previewReceipt} alt="فاتورة" style={{ width: "100%", borderRadius: 10 }} /><button type="button" className="btn-sm btn-teal" style={{ marginTop: 10 }} onClick={() => setPreviewReceipt("")}>إغلاق</button></div></div>}
      {confirmDialog && (
        <div className="confirm-overlay no-print"><div className="confirm-box"><p>{confirmDialog.message}</p><div className="confirm-actions"><button type="button" className="btn-confirm-yes" onClick={confirmDialog.onConfirm}>نعم</button><button type="button" className="btn-confirm-no" onClick={() => setConfirmDialog(null)}>إلغاء</button></div></div></div>
      )}

      <div className="app-content">
        {activeTab === 'main' && !activeModal && (
          <main className="main-view">
            <div className="hero-card">
              <div className="hero-top">
                <span className="hero-label">الرصيد الحالي</span>
                <strong className="hero-balance">{fmt(heroStats.net)}</strong>
                {usedCurrencies.length > 1 ? (
                  <select className="hero-cur-select" value={heroCurrency} onChange={(e) => setHeroCurrency(e.target.value)}>
                    {usedCurrencies.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : <span className="hero-cur-tag">{heroCurrency}</span>}
              </div>
              <div className="hero-divider" />
              <div className="hero-sub">ملخص الحسابات ({heroCurrency})</div>
              <div className="hero-kpis">
                <div className="hero-kpi"><small>↙ إجمالي الدخل</small><strong>{fmt(heroStats.inc)}</strong></div>
                <div className="hero-kpi"><small>↗ إجمالي المصروفات</small><strong>{fmt(heroStats.exp)}</strong></div>
              </div>
            </div>

            {Number(budgets[heroCurrency]) > 0 && (() => {
              const b = Number(budgets[heroCurrency]);
              const mk = todayStr().slice(0, 7);
              const mExp = transactions.filter((t) => t.kind === 'expense' && String(t.date).startsWith(mk) && accounts.find((x) => x.id === t.accountId)?.currency === heroCurrency).reduce((s, t) => s + t.amount, 0);
              const pct = Math.min(100, Math.round((mExp / b) * 100));
              const cls = pct >= 100 ? 'fill-out' : pct >= 75 ? 'fill-warn' : 'fill-in';
              return (<div className="card budget-card"><div className="budget-top"><span>الميزانية الشهرية ({heroCurrency})</span><b>{fmt(mExp)} / {fmt(b)} ({pct}%)</b></div><div className="chart-track"><div className={`chart-fill ${cls}`} style={{ width: `${pct}%` }} /></div>{pct >= 90 && <small className="txt-red">{pct >= 100 ? 'تنبيه: تجاوزت سقف الميزانية!' : 'تنبيه: اقتربت من سقف الميزانية!'}</small>}</div>);
            })()}
            {recurring.filter((r) => r.lastMonth !== todayStr().slice(0, 7)).map((r) => (
              <div key={r.id} className="alert-banner"><div className="alert-row"><span>التزام شهري: <b>{r.title}</b> ({fmt(r.amount)})</span><button type="button" className="btn-sm btn-teal" onClick={() => { const accId = accounts[0]?.id; if (!accId) return showToast('أضف حساباً أولاً'); setTransactions([{ id: uid(), accountId: accId, kind: r.kind, source: r.title, amount: Number(r.amount), date: todayStr(), notes: 'التزام متكرر' }, ...transactions]); setRecurring(recurring.map((x) => x.id === r.id ? { ...x, lastMonth: todayStr().slice(0, 7) } : x)); showToast('تم تسجيل الالتزام'); }}>تسجيل الآن</button></div></div>
            ))}
            <section className="card">
              <div className="clients-header">
                <h3>الحسابات</h3>
                <button type="button" className="add-inline-btn" onClick={openNewAccountModal}>+ إضافة حساب</button>
              </div>
              {accounts.length === 0 ? <div className="empty-state"><p>لا توجد حسابات بعد.</p><small>اضغط على "+ إضافة حساب" للبدء.</small></div> : (
                <div className="clients-list">
                  {accounts.map((acc) => {
                    const st = getAccountStats(acc.id);
                    return (
                      <div key={acc.id} className="client-row" onClick={() => { setReportAccountId(acc.id); setActiveTab('accounts'); }}>
                        <div className="client-right">
                          <div className="client-avatar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                          <div><strong className="client-name">{acc.name}</strong><div className="client-sub">الصافي {fmt(st.net)} {acc.currency} • {st.count} عملية</div></div>
                        </div>
                        <span className="client-dots">‹</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="floating-pills">
              <button type="button" className="pill-action pill-in" onClick={() => openNewTxModal('income')}>⊕ دخل</button>
              <button type="button" className="pill-action pill-out" onClick={() => openNewTxModal('expense')}>⊖ مصروف</button>
            </div>
          </main>
        )}

        {activeModal === 'tx' && (
          <div className="debt-screen">
            <div className="screen-top"><button type="button" className="back-btn" onClick={() => setActiveModal(null)}>← رجوع</button></div>
            <form className="card debt-form" onSubmit={saveTx}>
              <h3 className="form-title">{editingTxId ? 'تعديل عملية' : (txKind === 'income' ? 'تسجيل دخل' : 'تسجيل مصروف')}</h3>
              <div className="field"><label>الحساب</label><EditableDropdown value={txAccountName} onChange={setTxAccountName} options={accounts.map((a) => a.name)} placeholder="اختر أو اكتب اسم الحساب" /></div>
              <div className="field"><label>البيان / السبب (اختياري)</label><EditableDropdown value={txSource} onChange={setTxSource} options={txKind === 'income' ? incomeSources : expenseSources} placeholder="مثال: راتب، مبيعات، مقاضي..." /></div>
              <div className="field"><label>المبلغ</label><input type="number" inputMode="decimal" min="0.01" step="any" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="0" /></div>
              <div className="field"><label>التاريخ</label><input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} /></div>
              <div className="field"><label>ملاحظات</label><input value={txNotes} onChange={(e) => setTxNotes(e.target.value)} placeholder="تفاصيل إضافية..." /></div>
              <div className="field"><label>صورة الفاتورة / الإيصال (اختياري)</label><input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setTxReceipt(await compressReceiptImage(f)); showToast("تم إرفاق الصورة"); } catch { showToast("تعذر قراءة الصورة"); } } }} />{txReceipt && <img src={txReceipt} alt="فاتورة" className="receipt-thumb" />}</div>
              <button type="submit" className={`full-submit-btn ${txKind === 'income' ? 'btn-income' : 'btn-expense'}`}>حفظ</button>
            </form>
          </div>
        )}

        {activeModal === 'account' && (
          <div className="debt-screen">
            <div className="screen-top"><button type="button" className="back-btn" onClick={() => setActiveModal(null)}>← رجوع</button></div>
            <form className="card debt-form" onSubmit={saveAccount}>
              <h3 className="form-title">{editingAccId ? 'تعديل حساب' : 'إضافة حساب جديد'}</h3>
              <div className="field"><label>اسم الحساب / الشخص</label><input required value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="مثال: حسابي الشخصي، صالح..." /></div>
              <div className="field"><label>نوع الحساب</label><select className="select-input" value={accType} onChange={(e) => setAccType(e.target.value)}>{ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>
              <div className="field"><label>العملة</label><select className="select-input" value={accCurrency} onChange={(e) => setAccCurrency(e.target.value)}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="field"><label>رقم الهاتف (اختياري)</label><div className="phone-input-wrap"><input type="tel" value={accPhone} onChange={(e) => setAccPhone(e.target.value)} placeholder="77xxxxxxx" /><button type="button" className="contact-pick-btn" title="اختيار من جهات الاتصال" onClick={async () => { const c = await pickPhoneFromContacts(); if (c) { setAccPhone(c.phone); if (!accName.trim() && c.name) setAccName(c.name); } }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></button></div></div>
              <button type="submit" className="full-submit-btn btn-income">حفظ الحساب</button>
            </form>
          </div>
        )}

        {!activeModal && activeTab === 'accounts' && <ReportsView accounts={accounts} transactions={transactions} heroCurrency={heroCurrency} onPreviewReceipt={(img) => setPreviewReceipt(img)} reportAccountId={reportAccountId} setReportAccountId={setReportAccountId} onEditAccount={openEditAccountModal} onDeleteAccount={(id) => setConfirmDialog({ message: 'حذف الحساب وكل عملياته؟', onConfirm: () => { setAccounts(accounts.filter((a) => a.id !== id)); setTransactions(transactions.filter((t) => t.accountId !== id)); setReportAccountId(''); setConfirmDialog(null); showToast('تم الحذف'); } })} onEditTx={openEditTxModal} onAddTxForAccount={openAddTxForAccount} onDeleteTx={(id) => setConfirmDialog({ message: 'حذف هذه العملية؟', onConfirm: () => { setTransactions(transactions.filter((t) => t.id !== id)); setConfirmDialog(null); showToast('تم الحذف'); } })} showToast={showToast} getAccountStats={getAccountStats} />}
        {!activeModal && activeTab === 'debts' && <DebtsView debts={debts} setDebts={setDebts} currencies={currencies} setCurrencies={setCurrencies} />}
        {!activeModal && activeTab === 'settings' && (
          <div className="settings-wrap">
            <div className="card">
              <h3 className="card-title">بيانات الدخول والبصمة</h3>
              <div className="field"><label>اسم المستخدم</label><input value={editUser} onChange={(e) => setEditUser(e.target.value)} placeholder="اسم المستخدم" /></div>
              <div className="field"><label>كلمة المرور الجديدة</label><input type="password" value={editPass} onChange={(e) => setEditPass(e.target.value)} placeholder="اكتب كلمة مرور جديدة" /></div>
              <label className="notify-check"><input type="checkbox" checked={Boolean(authData?.bioEnabled)} onChange={(e) => { const next = { ...(authData || {}), bioEnabled: e.target.checked }; setAuthData(next); localStorage.setItem('masroufati_auth_v1', JSON.stringify(next)); }} /><span>تفعيل الدخول بالبصمة / بصمة الوجه</span></label>
              <div className="debt-actions-row">
                <button type="button" className="btn-sm btn-teal" onClick={async () => { if (!editUser.trim() || !editPass.trim()) return showToast('أدخل الاسم وكلمة المرور'); const next = { username: editUser.trim(), passHash: await hashPin(editPass.trim()), bioEnabled: Boolean(authData?.bioEnabled) }; setAuthData(next); localStorage.setItem('masroufati_auth_v1', JSON.stringify(next)); setEditPass(''); showToast('تم تحديث بيانات الدخول'); }}>حفظ التعديل</button>
                <button type="button" className="btn-sm btn-del" onClick={() => setLocked(true)}>تسجيل الخروج</button>
              </div>
            </div>
            <div className="card">
              <h3 className="card-title">الميزانية الشهرية ({heroCurrency})</h3>
              <div className="field"><label>تحديد سقف الصرف الشهري</label><input type="number" inputMode="decimal" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} placeholder={String(budgets[heroCurrency] || 0)} /></div>
              <button type="button" className="btn-sm btn-teal" onClick={() => { setBudgets({ ...budgets, [heroCurrency]: Number(budgetInput) || 0 }); setBudgetInput(''); showToast('تم حفظ الميزانية'); }}>حفظ الميزانية</button>
            </div>
            <div className="card">
              <h3 className="card-title">الالتزامات المتكررة (راتب / إيجار / فواتير)</h3>
              <div className="field"><label>اسم الالتزام</label><input value={recTitle} onChange={(e) => setRecTitle(e.target.value)} placeholder="مثال: إيجار، إنترنت، راتب..." /></div>
              <div className="filter-row-2">
                <input type="number" inputMode="decimal" value={recAmt} onChange={(e) => setRecAmt(e.target.value)} placeholder="المبلغ" />
                <select className="select-input" value={recKind} onChange={(e) => setRecKind(e.target.value)}><option value="expense">مصروف</option><option value="income">دخل</option></select>
              </div>
              <button type="button" className="btn-sm btn-teal" onClick={() => { if (!recTitle.trim() || !(Number(recAmt) > 0)) return showToast('أدخل الاسم والمبلغ'); setRecurring([...recurring, { id: uid(), title: recTitle.trim(), amount: Number(recAmt), kind: recKind, lastMonth: '' }]); setRecTitle(''); setRecAmt(''); showToast('تمت الإضافة'); }}>+ إضافة التزام شهري</button>
              {recurring.map((r) => <div key={r.id} className="alert-row" style={{ marginTop: 8 }}><span>{r.title} ({fmt(r.amount)})</span><button type="button" className="btn-sm btn-del" onClick={() => setRecurring(recurring.filter((x) => x.id !== r.id))}>حذف</button></div>)}
            </div>
            <div className="card">
              <h3 className="card-title">النسخ الاحتياطي والاستعادة</h3>
              <div className="debt-actions-row">
                <button type="button" className="tile-btn debt-btn-for" onClick={exportBackup}>حفظ نسخة احتياطية</button>
                <label className="tile-btn debt-btn-on" style={{ textAlign: 'center', cursor: 'pointer' }}>استعادة نسخة<input type="file" accept=".json,application/json,text/plain,*/*" onChange={importBackup} hidden /></label>
              </div>
            </div>
            <AboutView />
          </div>
        )}
      </div>

      <nav className="bottom-nav no-print">
        <button className={activeTab === 'main' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('main'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg><span>الرئيسية</span></button>
        <button className={activeTab === 'accounts' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('accounts'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>الحسابات</span></button>
        <button className={activeTab === 'debts' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('debts'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg><span>الديون</span></button>
        <button className={activeTab === 'settings' ? 'bottom-tab active' : 'bottom-tab'} onClick={() => { setActiveTab('settings'); setActiveModal(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>الضبط</span></button>
      </nav>
    </div></ErrorBoundary></ErrorBoundary>
  );
}
