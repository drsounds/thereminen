import { useState } from "react";
import { addSample, MAX_SAMPLE_BYTES, type SampleInfo } from "@/core/audio/sampleStore";
import { pickFileFromDevice } from "@/lib/deviceFiles";

export type UploadStatus = "idle" | "busy" | "trimmed" | "failed" | "tooLarge";

/** Picks a sound file from the device and adds it to the library. */
export function useUpload(onAdded?: (sample: SampleInfo) => void) {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const fail = (e: unknown) =>
    setStatus((e as { code?: string } | null)?.code === "TOO_LARGE" ? "tooLarge" : "failed");
  const upload = () =>
    pickFileFromDevice(
      "audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac",
      (file) => {
        if (file.size > MAX_SAMPLE_BYTES) return setStatus("tooLarge");
        setStatus("busy");
        addSample(file).then(
          ({ sample, trimmed }) => {
            setStatus(trimmed ? "trimmed" : "idle");
            onAdded?.(sample);
          },
          (e) => {
            console.error("Upload failed", e);
            fail(e);
          },
        );
      },
      { binary: true, maxBytes: MAX_SAMPLE_BYTES, onError: fail },
    );
  return { upload, status };
}
