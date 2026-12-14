import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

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
    'التاريخ': t.date,
    'النوع': t.kind === 'income' ? 'دخل' : 'خرج',
    'البيان': t.source || '',
    'المبلغ': t.amount,
    'الرصيد': t.runningBalance,
    'ملاحظات': t.notes || ''
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'كشف الحساب');
  const b64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
  await shareFile(b64, `تقرير_${acc.name}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function exportAccountPdf(el, fileName) {
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  const img = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const w = pdf.internal.pageSize.getWidth();
  const h = (canvas.height * w) / canvas.width;
  pdf.addImage(img, 'PNG', 0, 0, w, h);
  const b64 = pdf.output('datauristring').split(',')[1];
  await shareFile(b64, fileName, 'application/pdf');
}
