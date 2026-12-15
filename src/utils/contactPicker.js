import { Capacitor } from '@capacitor/core';
import { Contacts } from '@capacitor-community/contacts';

export async function pickPhoneFromContacts() {
  window.__skipAutoLock = true;
  try {
    if (Capacitor.isNativePlatform()) {
      let perm = await Contacts.checkPermissions();
      if (perm.contacts !== 'granted') perm = await Contacts.requestPermissions();
      if (perm.contacts !== 'granted') {
        alert('يرجى السماح بالوصول إلى جهات الاتصال من إعدادات التطبيق');
        return null;
      }
      const res = await Contacts.pickContact({ projection: { name: true, phones: true } });
      const c = res?.contact;
      const phone = c?.phones?.[0]?.number || '';
      const name = c?.name?.display || '';
      if (!phone) {
        alert('جهة الاتصال المختارة لا تحتوي على رقم هاتف');
        return null;
      }
      return { phone: String(phone).replace(/\s+/g, ''), name };
    }
    if ('contacts' in navigator && 'select' in navigator.contacts) {
      const res = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      const c = res?.[0];
      const phone = c?.tel?.[0] || '';
      return phone ? { phone: String(phone).replace(/\s+/g, ''), name: c?.name?.[0] || '' } : null;
    }
    alert('اختيار جهات الاتصال يعمل داخل تطبيق الأندرويد');
    return null;
  } catch (err) {
    alert('تعذر فتح جهات الاتصال: ' + (err?.message || err));
    return null;
  } finally {
    setTimeout(() => { window.__skipAutoLock = false; }, 1000);
  }
}
