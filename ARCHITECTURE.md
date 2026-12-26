# Architecture

The app module, settings structure, interface and update mechanism come from Soarfulness. The
instrument is new.

## Apps

Everything the instrument does is an _app_: a folder in `src/apps/` that the user can switch off.

| File            | Holds                                                         |
| --------------- | ------------------------------------------------------------- |
| `manifest.json` | id, name, kind, order, settings group, what it requires       |
| `settings.ts`   | its settings: type, defaults and key list                     |
| `app.ts`        | `defineApp({ manifest, settings, Panel, createRuntime })`     |
| `*Runtime.ts`   | what runs: gets `frame(frame, settings)` once per drawn frame |
| `*Panel.tsx`    | its dials, shown in the settings group the manifest names     |

`src/core/apps/catalog.ts` finds the folders by itself. To add an app, add a folder and its texts
(`dial.<setting>` in both `src/locales/*.json`).
Each frame the apps run by the manifest's `order`, lowest first.

## One frame

`src/studio/Studio.ts` owns the 3D scene, the audio and the loop.

1. **hands** reads the camera and writes the hands to `Performance`, in metres in front of the
   camera. Depth comes from how big the palm looks.
2. **theremin** turns distances to the rod and the loop into `hz` and `gain`, using **tuning**.
3. **gestures** turns pinches and tilts into modulations.
4. **tone** and **grains** play `hz` and `gain`. **keys** sends notes through the `KeyBus`.
5. **recorder** writes it all down, or during replay takes the place of the hands.

Sound: sources → equalizer → impulse response → reverb → volume → limiter → speakers and recorder.

## What is stored, and where

| What                    | Where                                                  |
| ----------------------- | ------------------------------------------------------ |
| Settings                | localStorage `thereminen:settings:v1`, one flat object |
| Samples, takes, presets | IndexedDB `thereminen`                                 |

Nothing is sent to a server. Setting keys are also in presets and take files, so renaming one
breaks old files. A take is replayed from its movements, so the sound is made again; the WAV in it
is what was heard.
