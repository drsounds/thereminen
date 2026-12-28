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

1. **hands** writes the hands to `Performance`, in metres in front of the camera. They come from the
   Roaming app (`RoamingFeed.ts`, Android only; what it sees is in `Performance.roaming`), or in the
   legacy mode from the camera and MediaPipe model in here. Depth comes from how big the palm looks.
2. **theremin** turns distances to the rod and the loop into `hz` and `gain`, using **tuning**.
3. **chords**, when on, steps through a scale's chords on a gesture of the pitch hand and reads the
   volume hand's fingers as melodies (`harmony.ts`, `fingers.ts` and `ChordPlayer.ts` have no audio
   or drawing). Its notes go through the `KeyBus`, so takes record them; `Performance.harmony` pulls
   the theremin's voice to the chord. `BeatClock` counts from the first note; on each line of the
   grid `ChordPlayer` looks at the hands, and what it sees there holds until the next one.
   `NoteLimiter` keeps the melodies and the theremin from far leaps and shrill notes, by octaves.
   `keySigns.ts` reads the signs that change the scale, and `steering.ts` how the volume hand steps
   through keys, scales and types of chord. `ChordPlayer` takes the new ones on a line of the grid, and
   they stand over what is set until that is changed or the chords stop.
   **hum**, when on, joins in through `chordsGuest`: `PitchTracker` follows the microphone, and a
   recorded phrase goes through Basic Pitch (`basicPitchWorker.ts`) and `compose.ts` to become a
   `Song`. Both only suggest notes. `ChordPlayer` changes chord and note on the lines of the grid,
   keeps the order of a fixed progression, and pulls every note to the key; `compose.ts` puts a
   phrase on the set tempo, not the tempo on the phrase.
4. **bodymin**, when on, finds the whole body in the camera picture (`Performance.view`), or takes
   what Roaming saw or felt (`Performance.roaming`, `MovementReader.ts` for steps and movements), and writes
   what it plays to `Performance.body`; **theremin** plays that on the next frame. **hands** then only
   looks for hands around the body's raised wrists (`bodyHands.ts`), for **chords** and **gestures**;
   `Performance.reaching` tells them from hands at the instrument. `BodyReader.ts` (landmarks to movement) and `BodyVoice.ts` (movement to sound) have no
   audio or drawing, and are the same in Soarfulness apart from their imports. Steps go through the
   `KeyBus`. `PartsReader.ts` tells what the head, elbows, knees and leaning ask for and which pose the
   arms make, for **chords**.
5. **gestures** turns pinches and tilts into modulations.
6. **tone** and **grains** play `hz` and `gain`. **keys** sends notes through the `KeyBus`.
7. **recorder** writes it all down, or during replay takes the place of the hands.

Sound: sources → equalizer → impulse response → reverb → volume → limiter → speakers and recorder.

## What is stored, and where

| What                    | Where                                                  |
| ----------------------- | ------------------------------------------------------ |
| Settings                | localStorage `thereminen:settings:v1`, one flat object |
| The hummed song         | localStorage `thereminen:hum-song:v1`                  |
| Samples, takes, presets | IndexedDB `thereminen`                                 |

Nothing is sent to a server. Setting keys are also in presets and take files, so renaming one
breaks old files. A take is replayed from its movements, so the sound is made again; the WAV in it
is what was heard.
