import { describe, it, expect } from "vitest";
import { androidIntentUrl, installContext } from "@/lib/platform";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,3; iOS 18_1; de_DE; de; scale=3.00; 1290x2796; 653722384)";
const IPHONE_TIKTOK =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/de Region/DE";
const IPHONE_FACEBOOK =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.40.107;FBBV/1;FBDV/iPhone15,3]";
const IPAD_AS_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ANDROID_INSTAGRAM =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 357.0.0.25.101 Android";
const ANDROID_TIKTOK =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 trill_370004 BytedanceWebview/d8a21c6";
const ANDROID_SNAPCHAT =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Snapchat/13.20.0.43";
const DESKTOP_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

describe("installContext", () => {
  it("sends social-app browsers on iPhone to Safari first", () => {
    expect(installContext(IPHONE_INSTAGRAM, 5, false)).toBe("ios-inapp");
    expect(installContext(IPHONE_TIKTOK, 5, false)).toBe("ios-inapp");
    expect(installContext(IPHONE_FACEBOOK, 5, false)).toBe("ios-inapp");
  });
  it("sends social-app browsers on Android to Chrome first", () => {
    expect(installContext(ANDROID_INSTAGRAM, 5, false)).toBe("android-inapp");
    expect(installContext(ANDROID_TIKTOK, 5, false)).toBe("android-inapp");
    expect(installContext(ANDROID_SNAPCHAT, 5, false)).toBe("android-inapp");
  });
  it("tells Safari, other iPhone browsers and iPads apart", () => {
    expect(installContext(IPHONE_SAFARI, 5, false)).toBe("ios-safari");
    expect(installContext(IPHONE_CHROME, 5, false)).toBe("ios-browser");
    expect(installContext(IPAD_AS_MAC, 5, false)).toBe("ios-safari");
  });
  it("recognises Android Chrome and desktops", () => {
    expect(installContext(ANDROID_CHROME, 5, false)).toBe("android");
    expect(installContext(DESKTOP_CHROME, 0, false)).toBe("desktop");
    expect(installContext(IPAD_AS_MAC, 0, false)).toBe("desktop");
  });
  it("reports an installed app whatever the browser", () => {
    expect(installContext(IPHONE_INSTAGRAM, 5, true)).toBe("installed");
    expect(installContext(DESKTOP_CHROME, 0, true)).toBe("installed");
  });
});

describe("androidIntentUrl", () => {
  it("reopens the same address in Chrome", () => {
    expect(androidIntentUrl("https://a.b/x?y=1")).toBe(
      "intent://a.b/x?y=1#Intent;scheme=https;package=com.android.chrome;end",
    );
  });
});
