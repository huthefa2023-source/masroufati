import { useState, useMemo } from 'react';
import EditableDropdown from './EditableDropdown';

const todayStr = () => new Date().toISOString().split('T')[0];
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function DebtsView({ debts, setDebts, currencies, setCurrencies }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalDir, setModalDir] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [payDebt, setPayDebt] = useState(null);
  const [payAmt, setPayAmt] = useState('');
  const [payNote, setPayNote] = useState('');
  const [form, setForm] = useState({
    person: '', phone: '', amount: '', currency: currencies[0] || 'ريال يمني (YER)',
    date: todayStr(), dueDate: '', notes: ''
  });

  const peopleList = useMemo(() => {
    return [...new Set(debts.map((d) => d.person).filter(Boolean))];
  }, [debts]);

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
    setForm({
      person: '', phone: '', amount: '', currency: currencies[0] || 'ريال يمني (YER)',
      date: todayStr(), dueDate: '', notes: ''
    });
    setModalDir(dir);
  };

  const openEdit = (d) => {
    setEditingId(d.id);
    setForm({
      person: d.person, phone: d.phone || '', amount: String(d.amount),
      currency: d.currency, date: d.date, dueDate: d.dueDate || '', notes: d.notes || ''
    });
    setModalDir(d.direction);
  };

  const saveDebt = (e) => {
    e.preventDefault();
    const amt = parseFloat(form.amount);
    if (!form.person.trim() || isNaN(amt) || amt <= 0) return;
    const cur = form.currency.trim() || 'ريال يمني (YER)';
    if (!currencies.includes(cur)) setCurrencies([...currencies, cur]);
    if (editingId) {
      setDebts(debts.map((d) => d.id === editingId ? { ...d, ...form, person: form.person.trim(), currency: cur, amount: amt } : d));
    } else {
      setDebts([{ id: Date.now().toString(), direction: modalDir, ...form, person: form.person.trim(), currency: cur, amount: amt, paid: 0, payments: [] }, ...debts]);
    }
    setModalDir(null);
  };

  const recordPayment = (e) => {
    e.preventDefault();
    const amt = parseFloat(payAmt);
    if (!payDebt || isNaN(amt) || amt <= 0) return;
    setDebts(debts.map((d) => {
      if (d.id !== payDebt.id) return d;
      const newPaid = Math.min(Number(d.amount), Number(d.paid || 0) + amt);
      const entry = { id: Date.now().toString(), amount: amt, date: todayStr(), note: payNote };
      return { ...d, paid: newPaid, payments: [...(d.payments || []), entry] };
    }));
    setPayDebt(null); setPayAmt(''); setPayNote('');
  };

  const deleteDebt = (id) => {
    if (window.confirm('هل تريد حذف هذا السجل نهائياً؟')) {
      setDebts(debts.filter((d) => d.id !== id));
    }
  };

  const shareWA = (d) => {
    const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
    const typeTxt = d.direction === 'for_me' ? 'مستحق لنا' : 'مستحق لكم';
    const msg = `مرحباً ${d.person}\nتذكير ودي بخصوص الدين (${typeTxt}):\nالمبلغ الأساسي: ${fmt(d.amount)} ${d.currency}\nالمسدد: ${fmt(d.paid || 0)}\nالمتبقي: ${fmt(rem)} ${d.currency}${d.dueDate ? `\nتاريخ الاستحقاق: ${d.dueDate}` : ''}`;
    const phone = (d.phone || '').replace(/[^0-9]/g, '');
    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="debts-container">
      {summaryByCurrency.length > 0 && (
        <div className="card">
          <h3 className="card-title">ملخص الديون حسب العملة</h3>
          {summaryByCurrency.map(([cur, vals]) => (
            <div key={cur} className="debt-currency-row">
              <strong>{cur}</strong>
              <div className="debt-currency-nums">
                <span className="txt-green">لي: {fmt(vals.forMe)}</span>
                <span className="txt-red">عليّ: {fmt(vals.onMe)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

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
        <input className="input" placeholder="ابحث باسم الشخص أو الملاحظات..." value={search} onChange={(e) => setSearch(e.target.value)} />

        {filtered.length === 0 ? <p className="empty-msg">لا توجد ديون مسجلة في هذا التصنيف.</p> : filtered.map((d) => {
          const rem = Math.max(0, Number(d.amount) - Number(d.paid || 0));
          const isOverdue = rem > 0 && d.dueDate && d.dueDate < todayStr();
          return (
            <div key={d.id} className="debt-card">
              <div className="debt-card-top">
                <div>
                  <strong>{d.person}</strong>
                  <span className={`badge ${d.direction === 'for_me' ? 'badge-for' : 'badge-on'}`}>{d.direction === 'for_me' ? 'دين لي' : 'دين عليّ'}</span>
                  {rem === 0 && <span className="badge badge-paid">مسدد</span>}
                  {isOverdue && <span className="badge badge-overdue">متأخر</span>}
                </div>
                <strong className={d.direction === 'for_me' ? 'txt-green' : 'txt-red'}>{fmt(rem)} {d.currency}</strong>
              </div>
              <div className="debt-meta">الإجمالي: {fmt(d.amount)} | المسدد: {fmt(d.paid || 0)}{d.dueDate ? ` | الاستحقاق: ${d.dueDate}` : ''}</div>
              {d.notes && <div className="debt-meta">{d.notes}</div>}
              <div className="debt-card-btns">
                {rem > 0 && <button className="btn-sm btn-teal" onClick={() => { setPayDebt(d); setPayAmt(String(rem)); }}>سداد / تحصيل</button>}
                <button className="btn-sm btn-wa" onClick={() => shareWA(d)}>واتساب</button>
                <button className="btn-sm btn-edit" onClick={() => openEdit(d)}>تعديل</button>
                <button className="btn-sm btn-del" onClick={() => deleteDebt(d.id)}>حذف</button>
              </div>
            </div>
          );
        })}
      </div>

      {modalDir && (
        <div className="modal-overlay">
          <form className="card modal-card" onSubmit={saveDebt}>
            <h3>{editingId ? 'تعديل دين' : (modalDir === 'for_me' ? 'تسجيل دين لي' : 'تسجيل دين عليّ')}</h3>
            <label>اسم الشخص / الجهة</label>
            <EditableDropdown value={form.person} onChange={(v) => setForm({ ...form, person: v })} options={peopleList} placeholder="اكتب أو اختر الاسم" />
            <label>رقم الهاتف (اختياري)</label>
            <input className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="77xxxxxxx" />
            <label>المبلغ</label>
            <input className="input" type="number" step="any" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" />
            <label>العملة</label>
            <EditableDropdown value={form.currency} onChange={(v) => setForm({ ...form, currency: v })} options={currencies} placeholder="اختر العملة" />
            <label>تاريخ الدين</label>
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <label>تاريخ الاستحقاق (اختياري)</label>
            <input className="input" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            <label>ملاحظات</label>
            <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="سبب الدين أو تفاصيل..." />
            <div className="modal-actions">
              <button type="submit" className="btn-primary">حفظ</button>
              <button type="button" className="btn-cancel" onClick={() => setModalDir(null)}>إلغاء</button>
            </div>
          </form>
        </div>
      )}

      {payDebt && (
        <div className="modal-overlay">
          <form className="card modal-card" onSubmit={recordPayment}>
            <h3>تسجيل سداد / تحصيل ({payDebt.person})</h3>
            <label>المبلغ المدفوع</label>
            <input className="input" type="number" step="any" required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
            <label>ملاحظة (اختياري)</label>
            <input className="input" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="دفعة جزئية / سداد كامل" />
            <div className="modal-actions">
              <button type="submit" className="btn-primary">تأكيد السداد</button>
              <button type="button" className="btn-cancel" onClick={() => setPayDebt(null)}>إلغاء</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
