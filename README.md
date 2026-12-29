# Thereminen

Play a theremin in the air. The camera sees your hands, a 3D theremin stands in the picture, and
one hand sets the pitch while the other sets the volume. Runs in the browser and as an Android app
(`se.thereminen.app`). Site: https://thereminen.app.spacify.se

- **Hands**: in the Android app, the [Roaming](https://github.com/drsounds/roaming-android-app) app
  follows them with its fast native tracking. The legacy mode, and the only one in a browser, is
  MediaPipe hand tracking in the page. Both run on the device. Without a camera, play by touch or mouse.
- **Sound**: Web Audio synthesis: an oscillator voice, plus a granular voice that plays short
  samples you upload (kept in the browser's own storage).
- **Effects**: five-band equalizer, impulse response (noise or any sample) and reverb.
- **Chords**: step through the chords of a scale with a gesture, and play melodies and riffs that
  fit them with the fingers of the other hand. A clock keeps you in time: changes wait for the next
  half beat, beat or bar. Bending a finger moves its own note of the chord to one that fits, and
  raising or lowering the hand moves the theremin's note. Each finger of the other hand is its own
  type of riff, and a step gap sets how far notes leap. A widest
  leap and a note ceiling keep them from jumping to far, shrill octaves. A thumb held up, down or to
  the side changes the scale while you play: to major, to minor or to the next one like it.
  The other hand can also change the key, the scale and the type of chord, if you turn that on: choose what
  each of its fingers does, and what raising or lowering the whole hand does.
- **Humming**: a humming voice picks chords and plays melodies on the same beat, in the same key.
  Record a hummed phrase and [Basic Pitch](https://github.com/spotify/basic-pitch) writes it down on
  the device; it comes back as a looping song with chords to play over.
- **Bodymin**: play with the whole body. Raise a hand for higher notes, move more for louder ones, and
  let your steps change chords or play notes, while you clean, walk, sit or turn around. The fingers of
  raised hands still change and bend chords and play riffs. The head, the elbows, the knees and leaning
  each vary their own notes of the harmony, and poses of the arms change the scale. With Roaming, steps and movements also play
  with the phone in a pocket.
- **Keys**: play along on a computer keyboard or the piano on screen.
- **Recording**: hand movements, keys, turned dials and the sound, and film if you want it.
  Replay takes, or export WAV, film, MIDI and JSON.

## Develop

Needs [Bun](https://bun.sh) and Node 22 or later.

```sh
bun install
bun run dev         # the camera needs https or localhost
bun run test
bun run typecheck
bun run lint
bun run icons       # after changing public/icon.svg
```

## Build

| Command                       | Result                                                       |
| ----------------------------- | ------------------------------------------------------------ |
| `bun run build:native-update` | `native-bundle/`, what the Android app updates itself from   |
| `bun run build:prod`          | `.output/`, the website                                      |
| `bun run start`               | serves both (`native-bundle/` at `/native`), port 3000       |
| `bun run build:capacitor`     | the offline bundle for the APK, then `bunx cap sync android` |

Both builds write `.output/`, so run `build:native-update` before `build:prod`.
`docker compose up --build` does all of it.

More: [ARCHITECTURE.md](ARCHITECTURE.md) for how the code fits together,
[CAPACITOR_APP.md](CAPACITOR_APP.md) for the Android app, live updates and releases.

## License

Copyright 2026 drsounds. Free software under the [GNU General Public License, version 3](LICENSE).

What others made keeps its own license. In this repository that is the font, Bungalow Sans
([SIL Open Font License 1.1](https://openfontlicense.org), based on
[Figtree](https://github.com/erikdkennedy/figtree)), the hand and pose models from
[MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache License 2.0), and the Gradle
wrapper in `android/` (Apache License 2.0).

Every build lists the licenses of all that is in it at `/licenses.txt`, also under _Settings, General_
(`scripts/vite-plugin-licenses.ts`).
