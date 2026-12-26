import { FilesetResolver } from "@mediapipe/tasks-vision";

let queue: Promise<unknown> = Promise.resolve();

type Files = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

/**
 * Starts MediaPipe tasks one after the other (its loader passes the module through a global, so two
 * at once would trip over each other), on the GPU when it can and on the CPU otherwise.
 */
export function startTask<T>(
  create: (files: Files, delegate: "GPU" | "CPU") => Promise<T>,
): Promise<T> {
  const started = queue.then(async () => {
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    return create(files, "GPU").catch((e) => {
      console.warn("[hands] no GPU delegate, using the CPU", e);
      return create(files, "CPU");
    });
  });
  queue = started.catch(() => {});
  return started;
}
