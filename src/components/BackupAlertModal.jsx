import { useState } from 'react';

export default function BackupAlertModal({ open, onBackup, onClose }) {
  const [dontShow, setDontShow] = useState(false);
  if (!open) return null;

  const handleAction = (doBackup) => {
    if (dontShow) localStorage.setItem('masroufati_hide_backup_alert', '1');
    if (doBackup) onBackup();
    onClose();
  };

  return (
    <div className="confirm-overlay no-print">
      <div className="backup-alert-box">
        <div className="backup-alert-hdr">
          <div className="cloud-badge">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0f766e" strokeWidth="2.2">
              <path d="M12 16V8m0 0-3 3m3-3 3 3"/>
              <path d="M20 16.5A4.5 4.5 0 0 0 17.5 8h-1.2A7 7 0 1 0 4 14.9"/>
            </svg>
          </div>
          <h3>تنبيه مهم لحفظ بياناتك</h3>
        </div>
        <p className="backup-alert-text">
          لحماية حساباتك وديونك من الفقدان عند حذف التطبيق أو تغيير الجهاز، ننصحك بحفظ نسخة احتياطية بانتظام ومشاركتها إلى جوجل درايف أو أي مكان آمن.
        </p>
        <label className="notify-check">
          <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
          <span>عدم إظهار هذا التنبيه مجدداً</span>
        </label>
        <div className="backup-alert-actions">
          <button type="button" className="btn-txt-muted" onClick={() => handleAction(false)}>لاحقاً</button>
          <button type="button" className="btn-txt-teal" onClick={() => handleAction(true)}>حفظ نسخة الآن</button>
        </div>
      </div>
    </div>
  );
}
