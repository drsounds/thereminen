// Hands the finished sound over to the page in blocks, so a take is saved without loss.
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 4096;
    this.fresh();
    this.running = true;
    this.port.onmessage = () => {
      this.running = false;
      this.flush();
      this.port.postMessage("done");
    };
  }

  fresh() {
    this.left = new Float32Array(this.size);
    this.right = new Float32Array(this.size);
    this.fill = 0;
  }

  flush() {
    if (!this.fill) return;
    const left = this.left.slice(0, this.fill);
    const right = this.right.slice(0, this.fill);
    this.port.postMessage([left, right], [left.buffer, right.buffer]);
    this.fresh();
  }

  process([input]) {
    if (!this.running) return false;
    // An unconnected or silent input has no channels; it still counts as time.
    const left = input[0];
    const right = input[1] ?? left;
    const frames = left?.length ?? 128;
    if (left) {
      this.left.set(left, this.fill);
      this.right.set(right, this.fill);
    }
    this.fill += frames;
    if (this.fill >= this.size) this.flush();
    return true;
  }
}
registerProcessor("thereminen-recorder", RecorderProcessor);
