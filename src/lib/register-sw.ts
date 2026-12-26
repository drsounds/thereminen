// Guarded service-worker registration for Thereminen.
// Registers /sw.js only in production browsers outside iframes/dev
// and supports ?sw=off as a kill switch that unregisters the app SW.

import { Capacitor } from "@capacitor/core";

function computeEligibility(): { supported: boolean; disabled: boolean } {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return { supported: false, disabled: true };
  }

  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const killSwitch = new URLSearchParams(window.location.search).get("sw") === "off";
  // The Capacitor app already serves every file from the device, and its
  // live updates (see src/lib/liveUpdate.ts) swap the whole bundle under the
  // same origin — a service worker's precache would keep serving the old
  // version's index.html/assets instead. Disabling it here also unregisters
  // one an earlier app version installed.
  const isNativeApp = Capacitor.isNativePlatform();
  const disabled = !import.meta.env.PROD || inIframe || killSwitch || isNativeApp;

  return { supported: true, disabled };
}

export function registerAppServiceWorker() {
  const { supported, disabled } = computeEligibility();
  if (!supported) return;

  if (disabled) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) =>
        Promise.all(
          regs
            .filter((r) => {
              const url =
                r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
              return url.endsWith("/sw.js");
            })
            .map((r) => r.unregister()),
        ),
      )
      .catch(() => {});
    return;
  }

  const register = () => {
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  };

  // This is called from a React effect (see __root.tsx), which for an app
  // this size routinely doesn't run until well after the window's own
  // "load" event has already fired (large JS bundle + assets finish
  // downloading, but hydration is still catching up) — `addEventListener`
  // on an event that already happened never calls back, so registration
  // would silently never happen. document.readyState stays "complete"
  // forever once load has fired, so checking it first covers both orders.
  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
}
