# The Android app

A Capacitor shell (`android/`, package `se.thereminen.app`) around the web app. The whole app is
inside the APK, hand tracking model included, so it works offline.

## Building

```sh
bun run build:capacitor
bunx cap sync android
cd android && ./gradlew assembleDebug     # needs JDK 21 and Android SDK 36
```

## Playing with Roaming

`RoamingBodyPlugin.java` binds to the motion service of the
[Roaming](https://github.com/drsounds/roaming-android-app) app and passes on the hands, body, steps
and movements it follows. The service sends the same as Roaming's broadcasts, without their queue.
The user starts the tracking in Roaming, with "Body and finger tracking" on. An APK without the
plugin, and a browser, use the legacy mode: the camera and models in the page.

## Live updates

The app updates its web part from the site, without a new APK:

1. `bun run build:native-update` builds `native-bundle/`, which `serve.mjs` serves at
   https://thereminen.app.spacify.se/native.
2. At start and on return, the app compares `/native/capacitor-live-update.json` with its own
   files, and downloads only what changed.
3. When the new version is used is the user's choice, in Settings > General. A version that fails
   to start is rolled back.

Changes to Java code, permissions or plugins need a new APK. The address is set in
`capacitor.config.ts`.

## Building the offline web bundle

GitHub Actions builds it once in `build-capacitor-web-bundle.yml` and shares it with the Android
jobs. `publish-capacitor-web-bundle.yml` attaches a copy to a GitHub release (manual).

## Releases

`capacitor-android-build.yml` runs on every push to main that touches the app. It always builds a
debug APK. With these repository secrets it also builds a signed bundle and sends it to Google Play:

| Secret                             | What                               |
| ---------------------------------- | ---------------------------------- |
| `ANDROID_UPLOAD_KEYSTORE_BASE64`   | the upload keystore, base64        |
| `ANDROID_UPLOAD_STORE_PASSWORD`    | its password                       |
| `ANDROID_UPLOAD_KEY_ALIAS`         | key alias                          |
| `ANDROID_UPLOAD_KEY_PASSWORD`      | key password                       |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | service account allowed to publish |

Variables: `ANDROID_AUTO_PUBLISH` (`false` = debug APK only) and `ANDROID_AUTO_PUBLISH_TRACK`
(default `internal`).

Google Play can't create an app through its API: create `se.thereminen.app` in Play Console and
upload the first bundle by hand. Never commit the keystore or its password.

## Links that open the app

`public/.well-known/assetlinks.json` tells Android that the site and the app belong together.
Replace the placeholder fingerprint with the SHA-256 of the **app signing key** from Play Console
(Setup > App signing). Until then, links open in the browser.

## The website

`docker-image.yml` builds and publishes `ghcr.io/<owner>/thereminen` on every push to main. It
then deploys through Coolify if the variables `COOLIFY_BASE_URL` and `COOLIFY_APP_UUID` and the
secret `COOLIFY_API_TOKEN` are set.
