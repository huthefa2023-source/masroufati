import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

export async function hashPin(pin) {
  const s = `masroufati_salt_${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(s);
}

export async function tryBiometricAuth() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const avail = await NativeBiometric.isAvailable({ useFallback: true });
    if (!avail.isAvailable) return false;
    await NativeBiometric.verifyIdentity({
      reason: 'فتح تطبيق مصروفاتي',
      title: 'التحقق الأمني',
      subtitle: 'استخدم بصمة الإصبع أو بصمة الوجه للدخول',
      negativeButtonText: 'استخدام كلمة المرور'
    });
    return true;
  } catch { return false; }
}

function hash31(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

export async function syncDebtNotification(debt) {
  if (!Capacitor.isNativePlatform()) return;
  const nid = hash31(String(debt.id));
  try {
    await LocalNotifications.cancel({ notifications: [{ id: nid }] });
    const rem = Math.max(0, Number(debt.amount) - Number(debt.paid || 0));
    if (!debt.dueDate || rem <= 0) return;
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return;
    await LocalNotifications.createChannel({ id: 'debts_due', name: 'تذكير الديون', importance: 4 });
    let at = new Date(`${debt.dueDate}T09:00:00`);
    if (at.getTime() <= Date.now()) at = new Date(Date.now() + 60000);
    const dirTxt = debt.direction === 'for_me' ? 'مستحق لك عند' : 'مستحق عليك لـ';
    await LocalNotifications.schedule({
      notifications: [{
        id: nid,
        channelId: 'debts_due',
        title: `تذكير استحقاق دين: ${debt.person}`,
        body: `${dirTxt} ${debt.person} مبلغ ${rem} ${debt.currency}`,
        schedule: { at, allowWhileIdle: true }
      }]
    });
  } catch {}
}

export async function cancelDebtNotification(debtId) {
  if (!Capacitor.isNativePlatform()) return;
  try { await LocalNotifications.cancel({ notifications: [{ id: hash31(String(debtId)) }] }); } catch {}
}
