import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { sanitizeCell } from './ledgerCore';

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
    'النوع': t.kind === 'income' ? 'دخل' : 'خرج',
    'البيان': sanitizeCell(t.source || ''),
    'المبلغ': Number(t.amount) || 0,
    'الرصيد': Number(t.runningBalance) || 0,
    'ملاحظات': sanitizeCell(t.notes || '')
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'كشف الحساب');
  await shareFile(XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }), `تقرير_${acc.name}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function exportAccountPdf(el, fileName) {
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  const img = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgH = (canvas.height * pageW) / canvas.width;
  let left = imgH;
  let pos = 0;
  pdf.addImage(img, 'PNG', 0, pos, pageW, imgH);
  left -= pageH;
  while (left > 0) {
    pos -= pageH;
    pdf.addPage();
    pdf.addImage(img, 'PNG', 0, pos, pageW, imgH);
    left -= pageH;
  }
  await shareFile(pdf.output('datauristring').split(',')[1], fileName, 'application/pdf');
}
