import { useState, useEffect } from 'react';
import { hashPin, tryBiometricAuth } from '../utils/securityAndNotify';

export default function LockScreen({ authData, onSaveAuth, onUnlock }) {
  const isSetup = !authData;
  const [user, setUser] = useState(authData?.username || '');
  const [pass, setPass] = useState('');
  const [useBio, setUseBio] = useState(true);
  const [err, setErr] = useState('');

  const runBio = async () => {
    const ok = await tryBiometricAuth();
    if (ok) onUnlock();
  };

  useEffect(() => {
    if (!isSetup && authData?.bioEnabled) runBio();
  }, [isSetup]);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!user.trim() || !pass.trim()) return setErr('أدخل اسم المستخدم وكلمة المرور');
    const h = await hashPin(pass.trim());
    if (isSetup) {
      const next = { username: user.trim(), passHash: h, bioEnabled: useBio };
      localStorage.setItem('masroufati_auth_v1', JSON.stringify(next));
      onSaveAuth(next);
      onUnlock();
    } else if (user.trim() === authData.username && h === authData.passHash) {
      onUnlock();
    } else {
      setErr('اسم المستخدم أو كلمة المرور غير صحيحة');
    }
  };

  return (
    <div className="lock-screen" dir="rtl">
      <form className="lock-card debt-form" onSubmit={submit}>
        <div className="lock-icon">🔐</div>
        <h2>{isSetup ? 'إعداد حساب الدخول' : 'تسجيل الدخول'}</h2>
        <p>{isSetup ? 'أنشئ اسم مستخدم وكلمة مرور لحماية تطبيق مصروفاتي' : 'أدخل بياناتك أو استخدم البصمة للدخول'}</p>
        <div className="field"><label>اسم المستخدم</label><input value={user} onChange={(e) => setUser(e.target.value)} placeholder="اكتب اسم المستخدم" /></div>
        <div className="field"><label>كلمة المرور</label><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" /></div>
        {isSetup && <label className="notify-check"><input type="checkbox" checked={useBio} onChange={(e) => setUseBio(e.target.checked)} /><span>تفعيل الدخول بالبصمة / الوجه أيضاً</span></label>}
        {err && <div className="lock-err">{err}</div>}
        <button type="submit" className="full-submit-btn btn-income">{isSetup ? 'حفظ والدخول' : 'دخول'}</button>
        {!isSetup && authData?.bioEnabled && (
          <button type="button" className="full-submit-btn btn-bio" onClick={runBio}>الدخول بالبصمة / الوجه</button>
        )}
      </form>
    </div>
  );
}
