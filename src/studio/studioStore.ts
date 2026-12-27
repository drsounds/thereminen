import { useSyncExternalStore } from "react";
import type { CameraStatus, HandsRuntime } from "@/apps/hands/HandsRuntime";
import type { RecorderRuntime } from "@/apps/recorder/RecorderRuntime";
import type { Studio } from "./Studio";

// The running studio, for the interface around it. Null until the user starts playing.

let studio: Studio | null = null;
const listeners = new Set<() => void>();

export function setStudio(next: Studio | null) {
  studio = next;
  for (const l of [...listeners]) l();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useStudio = () =>
  useSyncExternalStore(
    subscribe,
    () => studio,
    () => null,
  );

const nothing = () => () => {};
const OFF = { state: "off" } as const;
const IDLE = { kind: "idle" } as const;

/** Whether the camera, or Roaming, is on or on its way. */
export const isWatching = ({ state }: CameraStatus) =>
  state === "on" || state === "starting" || state === "roaming";

export function useCamera() {
  const hands = useStudio()?.runtime<HandsRuntime>("hands");
  const status = useSyncExternalStore(
    hands?.subscribe ?? nothing,
    () => hands?.status ?? OFF,
    () => OFF,
  );
  return { hands, status };
}

export function useRecorder() {
  const recorder = useStudio()?.runtime<RecorderRuntime>("recorder");
  const state = useSyncExternalStore(
    recorder?.subscribe ?? nothing,
    () => recorder?.state ?? IDLE,
    () => IDLE,
  );
  return { recorder, state, notice: recorder?.notice ?? null };
}
