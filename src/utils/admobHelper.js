import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
} from '@capacitor-community/admob';

// بدّل إلى false بعد وضع معرّفاتك الحقيقية من لوحة تحكم AdMob
const IS_TESTING = true;
const BANNER_ID = 'ca-app-pub-3940256099942544/9214589741';
const INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const COOLDOWN_MS = 3 * 60 * 1000;

let initialized = false;
let lastInterstitial = 0;

export async function initAdsAndBanner() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    if (!initialized) {
      try {
        const consent = await AdMob.requestConsentInfo();
        if (consent?.isConsentFormAvailable && consent?.status === AdmobConsentStatus.REQUIRED) {
          await AdMob.showConsentForm();
        }
      } catch {
        // تجاهل آمن في حال انقطاع الاتصال أو حجب خوادم الإعلانات
      }
      await AdMob.initialize({ initializeForTesting: IS_TESTING });
      initialized = true;
    }
    await AdMob.showBanner({
      adId: BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 66,
      isTesting: IS_TESTING,
    });
  } catch {
    // لا نُظهر أي خطأ يربك المستخدم
  }
}

export async function showInterstitialSmart() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  if (Date.now() - lastInterstitial < COOLDOWN_MS) return;
  try {
    if (!initialized) await initAdsAndBanner();
    await AdMob.prepareInterstitial({ adId: INTERSTITIAL_ID, isTesting: IS_TESTING });
    await AdMob.showInterstitial();
    lastInterstitial = Date.now();
  } catch {
    // تجاهل آمن
  }
}
