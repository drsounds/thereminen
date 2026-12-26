import { useSyncExternalStore } from "react";
import { dbAll, dbDelete, dbGet, dbPut, newId, requestPersistence } from "@/core/storage/db";
import { hzToMidi } from "@/core/performance/music";
import { detectPitch } from "./detectPitch";
import { encodeWav, interleave16 } from "./wav";

/** Longer uploads keep their first half minute: grains and impulses only need short sounds. */
export const MAX_SAMPLE_SECONDS = 30;
export const MAX_SAMPLE_BYTES = 60 * 1024 * 1024;

export type StoredSample = {
  id: string;
  name: string;
  audio: Blob;
  /** Seconds. */
  duration: number;
  /** MIDI note the sample sounds at when played back unchanged. */
  rootNote: number;
  createdAt: number;
};
export type SampleInfo = Omit<StoredSample, "audio">;

let list: readonly SampleInfo[] = [];
let loaded = false;
const NONE: readonly SampleInfo[] = [];
const listeners = new Set<() => void>();

function publish(next: readonly SampleInfo[]) {
  list = [...next].sort((a, b) => a.createdAt - b.createdAt);
  for (const l of [...listeners]) l();
}

const infoOf = ({ audio: _audio, ...info }: StoredSample): SampleInfo => info;

export async function loadSamples() {
  if (loaded) return;
  loaded = true;
  try {
    publish((await dbAll<StoredSample>("samples")).map(infoOf));
  } catch (e) {
    loaded = false;
    console.error("Could not read the saved samples", e);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadSamples();
  return () => {
    listeners.delete(listener);
  };
}

export const useSamples = () =>
  useSyncExternalStore(
    subscribe,
    () => list,
    () => NONE,
  );
export const sampleInfo = (id: string) => list.find((s) => s.id === id);
export const sampleAudio = async (id: string) => (await dbGet<StoredSample>("samples", id))?.audio;

export type UploadResult = { sample: SampleInfo; trimmed: boolean };

/** Decodes an uploaded file (rejects if it isn't audio), trims it and saves it on the device. */
export async function addSample(file: File): Promise<UploadResult> {
  const sampleRate = 48000;
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
  const trimmed = buffer.duration > MAX_SAMPLE_SECONDS;
  const length = Math.min(buffer.length, MAX_SAMPLE_SECONDS * buffer.sampleRate);
  const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) =>
    buffer.getChannelData(c).subarray(0, length),
  );
  const hz = detectPitch(channels[0], buffer.sampleRate);
  const sample: StoredSample = {
    id: newId(),
    name: file.name.replace(/\.[^.]+$/, "") || "sample",
    audio: trimmed
      ? encodeWav([interleave16(channels)], buffer.sampleRate, channels.length)
      : new Blob([await file.arrayBuffer()], { type: file.type }),
    duration: length / buffer.sampleRate,
    rootNote: hz ? Math.round(hzToMidi(hz)) : 60,
    createdAt: Date.now(),
  };
  await dbPut("samples", sample);
  requestPersistence();
  publish([...list, infoOf(sample)]);
  return { sample: infoOf(sample), trimmed };
}

export async function updateSample(
  id: string,
  patch: Partial<Pick<StoredSample, "name" | "rootNote">>,
) {
  publish(list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const stored = await dbGet<StoredSample>("samples", id);
  if (stored) await dbPut("samples", { ...stored, ...patch });
}

export async function deleteSample(id: string) {
  await dbDelete("samples", id);
  publish(list.filter((s) => s.id !== id));
}
