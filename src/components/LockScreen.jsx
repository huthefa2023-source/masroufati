import { useState, useEffect } from 'react';
import { hashPin, tryBiometricAuth } from '../utils/securityAndNotify';

export default function LockScreen({ pinHash, bioEnabled, onUnlock }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const runBio = async () => {
    const ok = await tryBiometricAuth();
    if (ok) onUnlock();
  };

  useEffect(() => {
    if (bioEnabled) runBio();
  }, [bioEnabled]);

  const press = async (digit) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next); setErr('');
    if (next.length === 4) {
      const h = await hashPin(next);
      if (h === pinHash) onUnlock();
      else { setErr('الرقم السري غير صحيح'); setPin(''); }
    }
  };

  return (
    <div className="lock-screen" dir="rtl">
      <div className="lock-card">
        <div className="lock-icon">🔒</div>
        <h2>مصروفاتي مقفل</h2>
        <p>أدخل الرقم السري المكون من 4 أرقام</p>
        <div className="pin-dots">{[0, 1, 2, 3].map((i) => <span key={i} className={`pin-dot ${i < pin.length ? 'filled' : ''}`} />)}</div>
        {err && <div className="lock-err">{err}</div>}
        <div className="pin-pad">
          {['1','2','3','4','5','6','7','8','9', bioEnabled ? '👆' : '', '0', '⌫'].map((k, idx) => (
            <button key={idx} type="button" className="pin-key" disabled={!k} onClick={() => {
              if (k === '⌫') setPin(pin.slice(0, -1));
              else if (k === '👆') runBio();
              else if (k) press(k);
            }}>{k}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
