import { useState, useMemo } from 'react';
import EditableDropdown from './EditableDropdown';
import { uid } from '../utils/ledgerCore';
import { syncDebtNotification, cancelDebtNotification } from '../utils/securityAndNotify';
import { exportDebtsExcel, exportDebtsPdf } from '../utils/nativeExport';
import { pickPhoneFromContacts } from '../utils/contactPicker';

const todayStr = () => new Date().toISOString().split('T')[0];
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const buildMsg = (d) => {
  const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
  const due = d.dueDate ? `\nتاريخ الاستحقاق: ${d.dueDate}` : '';
  const note = d.notes ? `\nالبيان: ${d.notes}` : '';
  if (d.direction === 'for_me') {
    return `مرحباً ${d.person}، تذكير ودي بخصوص المبلغ المستحق لنا:\nالإجمالي: ${fmt(d.amount)} ${d.currency}\nالمسدد: ${fmt(d.paid || 0)}\nالمتبقي: ${fmt(rem)} ${d.currency}${due}${note}`;
  }
  return `مرحباً ${d.person}، إشعار تأكيد للمبلغ المستحق لكم عندنا:\nالإجمالي: ${fmt(d.amount)} ${d.currency}\nالمسدد: ${fmt(d.paid || 0)}\nالمتبقي: ${fmt(rem)} ${d.currency}${due}${note}`;
};

const sendWA = (d) => {
  const phone = (d.phone || '').replace(/[^0-9]/g, '');
  const txt = encodeURIComponent(buildMsg(d));
  window.open(phone ? `https://wa.me/${phone}?text=${txt}` : `https://wa.me/?text=${txt}`, '_blank');
};

const sendSMS = (d) => {
  const phone = (d.phone || '').replace(/[^0-9+]/g, '');
  window.open(`sms:${phone}?body=${encodeURIComponent(buildMsg(d))}`, '_self');
};

export default function DebtsView({ debts, setDebts, currencies, setCurrencies }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalDir, setModalDir] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [notifyOnSave, setNotifyOnSave] = useState(false);
  const [payDebt, setPayDebt] = useState(null);
  const [payAmt, setPayAmt] = useState('');
  const [payNote, setPayNote] = useState('');
  const [notifyPay, setNotifyPay] = useState(true);
  const [form, setForm] = useState({
    person: '', phone: '', amount: '', currency: currencies[0] || 'ريال يمني (YER)',
    date: todayStr(), dueDate: '', notes: ''
  });

  const peopleList = useMemo(() => [...new Set(debts.map((d) => d.person).filter(Boolean))], [debts]);

  const summaryByCurrency = useMemo(() => {
    const map = {};
    debts.forEach((d) => {
      const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
      if (!map[d.currency]) map[d.currency] = { forMe: 0, onMe: 0 };
      if (d.direction === 'for_me') map[d.currency].forMe += rem;
      else map[d.currency].onMe += rem;
    });
    return Object.entries(map);
  }, [debts]);

  const dueAlerts = useMemo(() => {
    const t = todayStr();
    return debts.filter((d) => {
      const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
      return rem > 0 && d.dueDate && d.dueDate <= t;
    });
  }, [debts]);

  const filtered = useMemo(() => {
    return debts.filter((d) => {
      const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
      if (filter === 'for_me' && (d.direction !== 'for_me' || rem <= 0)) return false;
      if (filter === 'on_me' && (d.direction !== 'on_me' || rem <= 0)) return false;
      if (filter === 'paid' && rem > 0) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return d.person.toLowerCase().includes(q) || (d.notes || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [debts, filter, search]);

  const openAdd = (dir) => {
    setEditingId(null);
    setNotifyOnSave(false);
    setForm({ person: '', phone: '', amount: '', currency: currencies[0] || 'ريال يمني (YER)', date: todayStr(), dueDate: '', notes: '' });
    setModalDir(dir);
  };

  const openEdit = (d) => {
    setEditingId(d.id);
    setNotifyOnSave(false);
    setForm({ person: d.person, phone: d.phone || '', amount: String(d.amount), currency: d.currency, date: d.date, dueDate: d.dueDate || '', notes: d.notes || '' });
    setModalDir(d.direction);
  };

  const saveDebt = (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (!form.person.trim()) return alert('يرجى إدخال اسم الشخص / الجهة');
    if (isNaN(amt) || amt <= 0) return alert('يرجى إدخال مبلغ صحيح أكبر من 0');
    const cur = form.currency.trim() || 'ريال يمني (YER)';
    if (!currencies.includes(cur)) setCurrencies([...currencies, cur]);
    const prev = editingId ? debts.find((x) => x.id === editingId) : null;
    if (prev && amt < (prev.paid || 0)) return alert('المبلغ الجديد أقل من المبلغ المسدد بالفعل');
    const item = { id: editingId || uid(), direction: modalDir, ...form, person: form.person.trim(), currency: cur, amount: amt, paid: prev ? (prev.paid || 0) : 0, payments: prev ? (prev.payments || []) : [] };
    if (editingId) {
      setDebts(debts.map((d) => d.id === editingId ? { ...d, ...form, person: form.person.trim(), currency: cur, amount: amt } : d));
    } else {
      setDebts((prevList) => [item, ...prevList]);
    }
    syncDebtNotification(item);
    if (notifyOnSave) sendWA(item);
    setModalDir(null);
  };

  const recordPayment = (e) => {
    e.preventDefault();
    const amt = parseFloat(payAmt);
    if (!payDebt || isNaN(amt) || amt <= 0) return;
    const newPaid = Math.min(Number(payDebt.amount), Number(payDebt.paid || 0) + amt);
    const newRem = Math.max(0, Number(payDebt.amount) - newPaid);
    const updated = { ...payDebt, paid: newPaid }; syncDebtNotification(updated); setDebts(debts.map((d) => d.id !== payDebt.id ? d : { ...d, paid: newPaid, payments: [...(d.payments || []), { id: uid(), amount: amt, date: todayStr(), note: payNote }] }));
    if (notifyPay) {
      const msg = payDebt.direction === 'for_me'
        ? `شكراً جزيلاً ${payDebt.person}، تم استلام مبلغ ${fmt(amt)} ${payDebt.currency} سداداً من الدين.${newRem === 0 ? ' تم سداد كامل المبلغ، جزاك الله خيراً!' : ` المتبقي: ${fmt(newRem)} ${payDebt.currency}.`}`
        : `مرحباً ${payDebt.person}، تم سداد مبلغ ${fmt(amt)} ${payDebt.currency} من الدين المستحق لكم، وشكراً جزيلاً لتعاونكم.${newRem === 0 ? ' تم السداد بالكامل.' : ` المتبقي: ${fmt(newRem)} ${payDebt.currency}.`}`;
      const phone = (payDebt.phone || '').replace(/[^0-9]/g, '');
      window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
    setPayDebt(null); setPayAmt(''); setPayNote('');
  };

  const deleteDebt = (id) => {
    if (window.confirm('هل تريد حذف هذا السجل نهائياً؟')) { cancelDebtNotification(id); setDebts(debts.filter((d) => d.id !== id)); }
  };

  if (modalDir) {
    return (
      <div className="debt-screen">
        <div className="screen-top"><button type="button" className="back-btn" onClick={() => setModalDir(null)}>← رجوع</button></div>
        <form className="card debt-form" onSubmit={saveDebt}>
          <h3 className="form-title">{editingId ? 'تعديل بيانات الدين' : (modalDir === 'for_me' ? 'تسجيل دين لي' : 'تسجيل دين عليّ')}</h3>
          <div className="field"><label>اسم الشخص / الجهة</label><EditableDropdown value={form.person} onChange={(v) => setForm({ ...form, person: v })} options={peopleList} placeholder="اكتب أو اختر الاسم" /></div>
          <div className="field"><label>رقم الهاتف للتنبيه (اختياري)</label><div className="phone-input-wrap"><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="77xxxxxxx" /><button type="button" className="contact-pick-btn" title="اختيار من جهات الاتصال" onClick={async () => { const c = await pickPhoneFromContacts(); if (c) { setForm((prev) => ({ ...prev, phone: c.phone, person: prev.person.trim() ? prev.person : (c.name || prev.person) })); } }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></button></div></div>
          <div className="field"><label>المبلغ</label><input type="number" inputMode="decimal" min="0.01" step="any" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" /></div>
          <div className="field"><label>العملة</label><select className="select-input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div className="field"><label>تاريخ الدين</label><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="field"><label>تاريخ الاستحقاق (اختياري)</label><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
          <div className="field"><label>ملاحظات</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="سبب الدين أو تفاصيل..." /></div>
          <label className="notify-check"><input type="checkbox" checked={notifyOnSave} onChange={(e) => setNotifyOnSave(e.target.checked)} /><span>إرسال تنبيه واتساب للطرف الآخر بعد الحفظ</span></label>
          <button type="submit" className={`full-submit-btn ${modalDir === 'for_me' ? 'btn-income' : 'btn-expense'}`}>حفظ</button>
        </form>
      </div>
    );
  }

  if (payDebt) {
    return (
      <div className="debt-screen">
        <div className="screen-top"><button type="button" className="back-btn" onClick={() => setPayDebt(null)}>← رجوع</button></div>
        <form className="card debt-form" onSubmit={recordPayment}>
          <h3 className="form-title">تسجيل سداد / تحصيل ({payDebt.person})</h3>
          <div className="field"><label>المبلغ المدفوع</label><input type="number" inputMode="decimal" min="0.01" step="any" required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} /></div>
          <div className="field"><label>ملاحظة (اختياري)</label><input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="دفعة جزئية / سداد كامل" /></div>
          <label className="notify-check"><input type="checkbox" checked={notifyPay} onChange={(e) => setNotifyPay(e.target.checked)} /><span>إرسال رسالة شكر عبر واتساب بعد السداد</span></label>
          <button type="submit" className="full-submit-btn btn-income">تأكيد السداد</button>
        </form>
      </div>
    );
  }

  return (
    <div className="debts-container">
      {dueAlerts.length > 0 && (
        <div className="alert-banner">
          <strong>تنبيه: لديك {dueAlerts.length} دين مستحق أو متأخر!</strong>
          <div className="alert-items">{dueAlerts.map((d) => (
            <div key={d.id} className="alert-row">
              <span>{d.person} ({fmt(Math.max(0, d.amount - (d.paid || 0)))} {d.currency})</span>
              <button className="btn-sm btn-wa" onClick={() => sendWA(d)}>تنبيه الآن</button>
            </div>
          ))}</div>
        </div>
      )}

      {summaryByCurrency.length > 0 && (
        <div className="card">
          <h3 className="card-title">ملخص الديون حسب العملة</h3>
          {summaryByCurrency.map(([cur, vals]) => (
            <div key={cur} className="debt-currency-row">
              <strong>{cur}</strong>
              <div className="debt-currency-nums"><span className="txt-green">لي: {fmt(vals.forMe)}</span><span className="txt-red">عليّ: {fmt(vals.onMe)}</span></div>
            </div>
          ))}
        </div>
      )}

      <div className="export-row-2"><button type="button" className="btn-sm btn-teal" onClick={() => exportDebtsExcel(filtered)}>تصدير Excel للديون</button><button type="button" className="btn-sm btn-del" onClick={() => exportDebtsPdf(filtered)}>تصدير PDF للديون</button></div>
      <div className="debt-actions-row">
        <button className="tile-btn debt-btn-for" onClick={() => openAdd('for_me')}>+ دين لي (أقرضت)</button>
        <button className="tile-btn debt-btn-on" onClick={() => openAdd('on_me')}>- دين عليّ (استدنت)</button>
      </div>

      <div className="card">
        <div className="filter-pills">
          {[['all', 'الكل'], ['for_me', 'ديون لي'], ['on_me', 'ديون عليّ'], ['paid', 'مسدد']].map(([k, lbl]) => (
            <button key={k} className={`filter-pill ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{lbl}</button>
          ))}
        </div>
        <div className="field"><input placeholder="ابحث باسم الشخص أو الملاحظات..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>

        {filtered.length === 0 ? <p className="empty-msg">لا توجد ديون مسجلة في هذا التصنيف.</p> : filtered.map((d) => {
          const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
          const isOverdue = rem > 0 && d.dueDate && d.dueDate < todayStr();
          return (
            <div key={d.id} className="debt-card">
              <div className="debt-card-top">
                <div><strong>{d.person}</strong><span className={`badge ${d.direction === 'for_me' ? 'badge-for' : 'badge-on'}`}>{d.direction === 'for_me' ? 'دين لي' : 'دين عليّ'}</span>{rem === 0 && <span className="badge badge-paid">مسدد</span>}{isOverdue && <span className="badge badge-overdue">متأخر</span>}</div>
                <strong className={d.direction === 'for_me' ? 'txt-green' : 'txt-red'}>{fmt(rem)} {d.currency}</strong>
              </div>
              <div className="debt-meta">الإجمالي: {fmt(d.amount)} | المسدد: {fmt(d.paid || 0)}{d.dueDate ? ` | الاستحقاق: ${d.dueDate}` : ''}</div>
              {d.notes && <div className="debt-meta">{d.notes}</div>}
              <div className="debt-card-btns">
                {rem > 0 && <button className="btn-sm btn-teal" onClick={() => { setPayDebt(d); setPayAmt(String(rem)); }}>سداد / تحصيل</button>}
                <button className="btn-sm btn-wa" onClick={() => sendWA(d)}>تنبيه واتساب</button>
                <button className="btn-sm btn-sms" onClick={() => sendSMS(d)}>SMS</button>
                <button className="btn-sm btn-edit" onClick={() => openEdit(d)}>تعديل</button>
                <button className="btn-sm btn-del" onClick={() => deleteDebt(d.id)}>حذف</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
