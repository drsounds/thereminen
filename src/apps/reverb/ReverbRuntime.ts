import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { DryWet } from "@/core/audio/util";
import { RoomReverb } from "./RoomReverb";
import type { ReverbSettings } from "./settings";

const ID = "reverb";

export class ReverbRuntime implements AppRuntime<ReverbSettings> {
  private readonly mix: DryWet;
  private readonly room: RoomReverb;

  constructor(private readonly app: SceneAppContext) {
    this.mix = new DryWet(app.rig.ctx);
    this.room = new RoomReverb(app.rig.ctx);
    this.mix.send.connect(this.room.input);
    this.room.output.connect(this.mix.ret);
    app.rig.addInsert(ID, 30, this.mix.input, this.mix.output);
  }

  startup() {
    this.app.rig.setInsertActive(ID, true);
  }

  shutdown() {
    this.app.rig.setInsertActive(ID, false);
  }

  frame({ performance: perf }: FrameContext, s: Readonly<ReverbSettings>) {
    this.mix.setMix(perf.mod("reverbMix") ?? s.reverbMix / 100);
    this.room.set(s);
  }

  dispose() {
    this.app.rig.removeInsert(ID);
    this.room.dispose();
    this.mix.dispose();
  }
}
