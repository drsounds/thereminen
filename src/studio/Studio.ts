import * as THREE from "three";
import { appFlags, appRegistry } from "@/core/apps/catalog";
import { AppHost } from "@/core/apps/host";
import {
  getSettings,
  pickSlice,
  subscribeSettings,
  type SettingsSnapshot,
} from "@/core/apps/settings";
import type { AppRuntime, FrameContext } from "@/core/apps/types";
import { AudioRig } from "@/core/audio/AudioRig";
import { SampleBank } from "@/core/audio/SampleBank";
import { KeyBus } from "@/core/performance/KeyBus";
import { Performance } from "@/core/performance/Performance";
import type { PlaybackSource } from "@/core/performance/types";

/**
 * The host: owns the 3D scene, the audio rig and the render loop, and runs every app in them.
 * Create it from a click or tap: browsers only let sound start from one.
 */
export class Studio {
  readonly rig = new AudioRig();
  readonly keys = new KeyBus();
  readonly performance = new Performance();
  private readonly samples = new SampleBank(this.rig.ctx);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.01, 20);
  private readonly runtimes = new Map<string, AppRuntime<object>>();
  private readonly host: AppHost;
  private readonly resize: ResizeObserver;
  private readonly unsubscribe: () => void;
  private playback: PlaybackSource | null = null;
  private effective: SettingsSnapshot = {};
  private slices = new Map<string, object>();
  private override: SettingsSnapshot | null = null;
  private last = 0;
  private frameId = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x0b0714);
    this.refreshSettings();
    this.host = new AppHost(
      appRegistry,
      {
        scene: this.scene,
        canvas,
        rig: this.rig,
        samples: this.samples,
        keys: this.keys,
        performance: this.performance,
        currentSettings: () => this.effective,
        setPlayback: (source) => this.setPlayback(source),
      },
      appFlags,
      (id, runtime) => this.runtimes.set(id, runtime),
    );
    this.unsubscribe = subscribeSettings(() => this.refreshSettings());
    this.resize = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      if (clientWidth && clientHeight) this.renderer.setSize(clientWidth, clientHeight, false);
    });
    this.resize.observe(canvas);
    document.addEventListener("visibilitychange", this.onVisibility);
    void this.rig.resume();
    this.frameId = requestAnimationFrame(this.frame);
  }

  /** An app's runtime by id, for the parts of the interface that belong to it. */
  runtime<R>(id: string): R | undefined {
    return this.runtimes.get(id) as R | undefined;
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.resize.disconnect();
    this.unsubscribe();
    this.host.dispose();
    this.renderer.dispose();
    this.rig.dispose();
  }

  private readonly frame = (ms: number) => {
    this.frameId = requestAnimationFrame(this.frame);
    const time = ms / 1000;
    // Capped, so returning from a pause doesn't make everything jump.
    const dt = Math.min(0.1, Math.max(0.001, time - this.last));
    this.last = time;
    this.applyPlayback();
    const frame: FrameContext = {
      time,
      dt,
      camera: this.camera,
      performance: this.performance,
      cameraOn: this.scene.background instanceof THREE.VideoTexture,
    };
    this.host.frame(frame, (id) => this.slices.get(id));
    this.renderer.render(this.scene, this.camera);
  };

  private setPlayback(source: PlaybackSource | null) {
    this.playback = source;
    this.performance.playback = !!source;
    this.performance.gain = 0;
    this.performance.setHands([]);
    this.syncOverride();
  }

  private applyPlayback() {
    if (!this.playback) return;
    this.syncOverride();
    const moment = this.playback.now();
    if (!moment) return;
    const p = this.performance;
    p.instrument = this.playback.instrument;
    p.hz = moment.hz;
    p.gain = moment.gain;
    if (p.hands !== moment.hands) p.setHands(moment.hands);
  }

  private syncOverride() {
    const override = this.playback?.settings() ?? null;
    if (override === this.override) return;
    this.override = override;
    this.refreshSettings();
  }

  private refreshSettings() {
    this.effective = {
      ...appRegistry.settingsDefaults(),
      ...getSettings(),
      ...this.override,
    };
    this.slices = new Map();
    for (const { manifest, settings } of appRegistry.list())
      if (settings) this.slices.set(manifest.id, pickSlice(settings.defaults, this.effective));
  }

  private readonly onVisibility = () => {
    // No frames are drawn in the background, so a held note would hang.
    if (document.hidden) void this.rig.ctx.suspend();
    else void this.rig.resume();
  };
}
