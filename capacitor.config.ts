import type { CapacitorConfig } from "@capacitor/cli";

// Ships the built web app as an installable, fully offline Android app. webDir has no
// `server.url`, so Capacitor loads everything out of the APK. See CAPACITOR_APP.md.
const config: CapacitorConfig = {
  appId: "se.thereminen.app",
  appName: "Thereminen",
  webDir: ".output/public",
  server: {
    // https, so the page is a secure context: getUserMedia (the camera) and AudioWorklet
    // don't exist without one.
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // Fullscreen: Capacitor's SystemBars plugin would otherwise undo MainActivity's
    // immersive mode.
    SystemBars: {
      hidden: true,
    },
    // Native LiveUpdatePlugin: pulls the web app currently deployed here in the background and
    // switches to it. See CAPACITOR_APP.md's "Live updates".
    LiveUpdate: {
      url: "https://thereminen.app.spacify.se/native",
    },
  },
};

export default config;
