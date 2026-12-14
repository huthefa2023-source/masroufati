import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { fmt, sanitizeCell } from './ledgerCore';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function shareFile(base64, fileName, mime) {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
    await Share.share({ title: fileName, url: res.uri });
  } else {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
    a.download = fileName;
    a.click();
  }
}

export async function exportAccountExcel(acc, txs) {
  const rows = txs.map((t) => ({
    'التاريخ': sanitizeCell(t.date),
    'المبلغ': Number(t.amount) || 0,
    'دخل': t.kind === 'income' ? Number(t.amount) || 0 : 0,
    'خرج': t.kind === 'expense' ? Number(t.amount) || 0 : 0,
    'تفاصيل المبلغ': sanitizeCell([t.source, t.notes].filter(Boolean).join(' - ')),
    'الرصيد التراكمي': Number(t.runningBalance) || 0
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'كشف الحساب');
  await shareFile(XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }), `كشف_${acc.name}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function exportAccountPdf(acc, stats, txs) {
  const wrap = document.createElement('div');
  wrap.dir = 'rtl';
  wrap.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#fff;padding:28px;font-family:sans-serif;color:#0f172a;box-sizing:border-box;';
  const rowsHtml = txs.map((t) => {
    const det = esc([t.source, t.notes].filter(Boolean).join(' - ') || '-');
    const incCol = t.kind === 'income' ? fmt(t.amount) : '0';
    const expCol = t.kind === 'expense' ? fmt(t.amount) : '0';
    const balCol = t.runningBalance < 0 ? '#b91c1c' : '#15803d';
    return `<tr><td>${esc(t.date)}</td><td><b>${fmt(t.amount)}</b></td><td style="color:#15803d">${incCol}</td><td style="color:#b91c1c">${expCol}</td><td>${det}</td><td style="color:${balCol};font-weight:700">${fmt(t.runningBalance)}</td></tr>`;
  }).join('');
  const statusLbl = stats.net > 0 ? 'صافي دخل' : stats.net < 0 ? 'صافي خرج' : 'متوازن';
  const netBg = stats.net < 0 ? '#fca5a5' : '#bbf7d0';
  const today = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
  wrap.innerHTML = `
    <style>
      .r-hdr{display:flex;justify-content:space-between;align-items:center;font-size:11px;line-height:1.5;margin-bottom:8px}
      .r-title{text-align:center;color:#1d4ed8;font-size:15px;font-weight:800;text-decoration:underline;margin-bottom:10px}
      .r-tbl{width:100%;border-collapse:collapse;font-size:11.5px;text-align:center}
      .r-tbl th,.r-tbl td{border:1px solid #64748b;padding:7px 5px}
      .r-tbl th{background:#cbd5e1;color:#1e3a8a;font-weight:800}
      .r-sum{background:#e2e8f0;font-weight:800}
      .r-ftr{display:flex;justify-content:space-between;border-top:1px solid #94a3b8;margin-top:24px;padding-top:6px;font-size:10px;color:#475569}
    </style>
    <div class="r-hdr">
      <div><b>تطبيق مصروفاتي</b><br/>المهندس حذيفة اليوسفي<br/>Huthefa2023@gmail.com</div>
      <div style="text-align:center"><div style="width:46px;height:46px;border-radius:12px;background:#0f766e;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;margin:0 auto">م</div></div>
      <div style="text-align:left"><b>Masroufati App</b><br/>Eng. Huzaifa Al-Yousifi<br/>Huthefa2023@gmail.com</div>
    </div>
    <div class="r-title">كشف حساب - ${esc(acc.name)} (${esc(acc.currency)})</div>
    <table class="r-tbl">
      <thead><tr><th>التاريخ</th><th>المبلغ</th><th>دخل</th><th>خرج</th><th>تفاصيل المبلغ</th><th>الرصيد التراكمي</th></tr></thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="6">لا توجد عمليات</td></tr>'}
        <tr class="r-sum"><td colspan="2" style="color:#1e3a8a">إجمالي العمليات</td><td style="color:#15803d">${fmt(stats.inc)}</td><td style="color:#b91c1c">${fmt(stats.exp)}</td><td colspan="2"></td></tr>
        <tr><td colspan="2" style="color:#1e3a8a;font-weight:800">الرصيد الإجمالي - ${statusLbl}</td><td colspan="4" style="background:${netBg};font-weight:800">${fmt(stats.net)} ${esc(acc.currency)}</td></tr>
      </tbody>
    </table>
    <div class="r-ftr"><span>تطبيق مصروفاتي</span><span>1 / 1</span><span>${today}</span></div>`;
  document.body.appendChild(wrap);
  try {
    const canvas = await html2canvas(wrap, { scale: 2, backgroundColor: '#ffffff' });
    const img = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const imgH = (canvas.height * pageW) / canvas.width;
    let left = imgH; let pos = 0;
    pdf.addImage(img, 'PNG', 0, pos, pageW, imgH);
    left -= pageH;
    while (left > 0) { pos -= pageH; pdf.addPage(); pdf.addImage(img, 'PNG', 0, pos, pageW, imgH); left -= pageH; }
    await shareFile(pdf.output('datauristring').split(',')[1], `كشف_${acc.name}.pdf`, 'application/pdf');
  } finally {
    document.body.removeChild(wrap);
  }
}
