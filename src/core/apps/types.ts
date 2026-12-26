import type { ComponentType } from "react";
import type * as THREE from "three";
import type { AudioRig } from "@/core/audio/AudioRig";
import type { SampleBank } from "@/core/audio/SampleBank";
import type { KeyBus } from "@/core/performance/KeyBus";
import type { Performance } from "@/core/performance/Performance";
import type { PlaybackSource } from "@/core/performance/types";

// The app ("plugin") contract, cloned from drsounds/soarfulness. Every feature that can be
// switched on, tuned or left out lives in its own folder under src/apps/<id>/ with:
//
//   manifest.json  who the app is and what it depends on (AppManifest)
//   settings.ts    its slice of the persisted settings + defaults
//   app.ts         defineApp({ manifest, settings, Panel?, createRuntime? })
//   *.ts / *.tsx   one class / component / hook per file
//
// The registry (registry.ts) validates every manifest, resolves the dependency graph and hands
// the apps out in load order. See ARCHITECTURE.md.

/** What kind of feature an app is; used for grouping in docs and tooling. */
export type AppKind =
  /** Makes sound (tone, grains). */
  | "source"
  /** Processes sound: an insert in the audio chain (EQ, impulse response, reverb). */
  | "effect"
  /** Draws something in the 3D scene (the instrument). */
  | "scene-fx"
  /** Something to play with (hands, gestures, keys). */
  | "input"
  /** Anything else. */
  | "feature";

export type AppManifest = {
  /** kebab-case, equal to the folder name under src/apps/. */
  id: string;
  /** The in-app (Swedish) label, e.g. "EFTERKLANG". */
  name: string;
  /** Plain English title. */
  title: string;
  /** Semantic version of the app's own contract (settings keys, exports). */
  version: string;
  description: string;
  kind: AppKind;
  /** Settings sub view the app's Panel is shown in (SETTINGS_GROUPS id). */
  settingsGroup?: string;
  /** Other apps this one needs, id → semver range ("^1.0.0", "1.x", "*"). */
  dependencies?: Record<string, string>;
  /** Apps it works with when present but doesn't need. */
  optionalDependencies?: Record<string, string>;
  /**
   * Where the app's runtime sits in the host's start and frame order (lower first, default 0).
   * Dependencies always come first. For effects this is also the order of the audio chain.
   */
  order?: number;
  /** Only on the web site: the native app keeps it off. */
  webOnly?: boolean;
  /** False for apps the user can't switch off from APPS (default true). */
  switchable?: boolean;
  /** Off-by-default apps say so; the defaults in settings.ts are the truth. */
  defaultEnabled?: boolean;
};

/** An app's slice of the persisted settings snapshot. */
export type AppSettingsSlice<S extends object> = {
  defaults: Readonly<S>;
  keys: readonly (keyof S)[];
};

/** Handed to createRuntime once, when the studio starts. */
export type SceneAppContext = {
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  rig: AudioRig;
  samples: SampleBank;
  keys: KeyBus;
  performance: Performance;
  /** Every setting in use right now (what the user set, or a take's while it plays). */
  currentSettings(): Record<string, unknown>;
  /** Plays a take's movements instead of the live hands; null goes back to live. */
  setPlayback(source: PlaybackSource | null): void;
};

/** Handed to AppRuntime.frame every rendered frame. Read-only for apps. */
export type FrameContext = {
  /** Seconds since the page loaded (animation clock). */
  time: number;
  /** Seconds since the last frame. */
  dt: number;
  camera: THREE.PerspectiveCamera;
  performance: Performance;
  /** Whether the camera picture is behind the scene. */
  cameraOn: boolean;
};

/**
 * The live part of an app. The host creates every runtime when the studio starts, then calls
 * startup() on the enabled apps and shutdown() on the disabled ones. Turning an app on or off
 * calls the same pair; a disabled app's frame() is not called at all. Both must be safe to call
 * repeatedly. dispose() is the final teardown.
 */
export interface AppRuntime<S extends object = object> {
  startup?(): void;
  shutdown?(): void;
  frame?(frame: FrameContext, settings: Readonly<S>): void;
  dispose(): void;
}

export type AppDefinition<S extends object = object, R extends AppRuntime<S> = AppRuntime<S>> = {
  manifest: AppManifest;
  settings?: AppSettingsSlice<S>;
  /** The app's dials, shown in its settingsGroup while the app is on. */
  Panel?: ComponentType;
  createRuntime?: (ctx: SceneAppContext) => R;
};

/** Identity helper that keeps the settings/runtime types of an app. */
export function defineApp<S extends object, R extends AppRuntime<S> = AppRuntime<S>>(
  def: AppDefinition<S, R>,
): AppDefinition<S, R> {
  return def;
}

/** Any app, whatever its settings and runtime types (registry storage). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAppDefinition = AppDefinition<any, any>;
