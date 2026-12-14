import { Capacitor } from '@capacitor/core';
import { Contacts } from '@capacitor-community/contacts';

export async function pickPhoneFromContacts() {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Contacts.requestPermissions();
      if (perm.contacts !== 'granted') return null;
      const { contact } = await Contacts.pickContact({ projection: { name: true, phones: true } });
      const phone = contact?.phones?.[0]?.number || '';
      const name = contact?.name?.display || '';
      return phone ? { phone: phone.replace(/\s+/g, ''), name } : null;
    }
    if ('contacts' in navigator && 'select' in navigator.contacts) {
      const res = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      const c = res?.[0];
      const phone = c?.tel?.[0] || '';
      return phone ? { phone: phone.replace(/\s+/g, ''), name: c?.name?.[0] || '' } : null;
    }
  } catch {
    return null;
  }
  return null;
}
