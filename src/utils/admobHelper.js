import { Capacitor } from '@capacitor/core';

const AD_CONFIG = {
  bannerId: 'ca-app-pub-3940256099942544/9214589741',
  interstitialId: 'ca-app-pub-3940256099942544/1033173712',
  isTesting: true,
  minGapMs: 180000
};

let initialized = false;
let lastInterstitialAt = 0;

export async function initAdsAndBanner() {
  if (!Capacitor.isNativePlatform() || initialized) return;
  try {
    const { AdMob, BannerAdSize, BannerAdPosition, BannerAdPluginEvents } = await import('@capacitor-community/admob');
    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, (err) => {
      alert('فشل تحميل إعلان البانر: ' + JSON.stringify(err));
    });
    await AdMob.initialize();
    initialized = true;
    await AdMob.showBanner({
      adId: AD_CONFIG.bannerId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 62,
      isTesting: AD_CONFIG.isTesting
    });
  } catch (err) {
    alert('خطأ AdMob: ' + (err?.message || JSON.stringify(err)));
  }
}

export async function showInterstitialSmart() {
  if (!Capacitor.isNativePlatform()) return;
  if (Date.now() - lastInterstitialAt < AD_CONFIG.minGapMs) return;
  try {
    const { AdMob } = await import('@capacitor-community/admob');
    if (!initialized) { await AdMob.initialize(); initialized = true; }
    await AdMob.prepareInterstitial({ adId: AD_CONFIG.interstitialId, isTesting: AD_CONFIG.isTesting });
    await AdMob.showInterstitial();
    lastInterstitialAt = Date.now();
  } catch (err) {
    alert('خطأ الإعلان البيني: ' + (err?.message || JSON.stringify(err)));
  }
}
