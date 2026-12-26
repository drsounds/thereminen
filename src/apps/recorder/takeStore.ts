import { useSyncExternalStore } from "react";
import { dbAll, dbDelete, dbGet, dbPut, newId, requestPersistence } from "@/core/storage/db";
import type { Take, TakeData } from "./take";

export type TakeInfo = {
  id: string;
  name: string;
  createdAt: number;
  duration: number;
  hasAudio: boolean;
  /** MIME type of the film, if there is one. */
  video: string | null;
  keyCount: number;
};

let list: readonly TakeInfo[] = [];
let loaded = false;
const NONE: readonly TakeInfo[] = [];
const listeners = new Set<() => void>();

const infoOf = (t: Take): TakeInfo => ({
  id: t.id,
  name: t.name,
  createdAt: t.createdAt,
  duration: t.duration,
  hasAudio: !!t.audio,
  video: t.video?.type ?? null,
  keyCount: t.keys.filter((k) => k.type === "on").length,
});

function publish(next: readonly TakeInfo[]) {
  list = [...next].sort((a, b) => b.createdAt - a.createdAt);
  for (const l of [...listeners]) l();
}

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    publish((await dbAll<Take>("takes")).map(infoOf));
  } catch (e) {
    loaded = false;
    console.error("Could not read the saved takes", e);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
}

export const useTakes = () =>
  useSyncExternalStore(
    subscribe,
    () => list,
    () => NONE,
  );
export const getTake = (id: string) => dbGet<Take>("takes", id);

export async function saveTake(data: TakeData, media: Pick<Take, "audio" | "video"> = {}) {
  await load();
  const take: Take = { ...data, ...media, id: newId() };
  await dbPut("takes", take);
  requestPersistence();
  publish([...list, infoOf(take)]);
  return take;
}

export async function renameTake(id: string, name: string) {
  const take = await getTake(id);
  if (!take) return;
  await dbPut("takes", { ...take, name });
  publish(list.map((t) => (t.id === id ? { ...t, name } : t)));
}

export async function deleteTake(id: string) {
  await dbDelete("takes", id);
  publish(list.filter((t) => t.id !== id));
}
