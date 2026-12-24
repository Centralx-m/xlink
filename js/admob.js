import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize
} from '@capacitor-community/admob';

const ADMOB_BANNER_UNIT_ID = 'ca-app-pub-1321753983972308/7711174176';
const GOOGLE_TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';

// Keep test ads enabled in debug builds. Only switch this off in a reviewed
// production release after the AdMob app and ad unit are approved.
const TEST_ADS = true;
let startupPromise;

export function startXLinkAds() {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(false);
  if (startupPromise) return startupPromise;

  startupPromise = (async () => {
    try {
      let consent;
      try {
        consent = await AdMob.requestConsentInfo();
        if (consent.isConsentFormAvailable) {
          consent = await AdMob.showConsentForm();
        }
      } catch (consentError) {
        console.warn('[XLink Ads] Consent flow unavailable; ads remain disabled.', consentError);
        return false;
      }

      if (!consent?.canRequestAds) {
        console.info('[XLink Ads] Consent does not permit ad requests.');
        return false;
      }

      await AdMob.initialize();
      await AdMob.showBanner({
        adId: TEST_ADS ? GOOGLE_TEST_BANNER_UNIT_ID : ADMOB_BANNER_UNIT_ID,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 64,
        isTesting: TEST_ADS
      });
      console.info('[XLink Ads] Banner request started in test mode:', TEST_ADS);
      return true;
    } catch (error) {
      console.warn('[XLink Ads] Ads failed to initialize; XLink remains usable.', error);
      return false;
    }
  })();

  return startupPromise;
}
