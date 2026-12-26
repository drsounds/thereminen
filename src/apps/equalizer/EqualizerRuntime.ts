import type { AppRuntime, FrameContext, SceneAppContext } from "@/core/apps/types";
import { Equalizer } from "./Equalizer";
import type { EqualizerSettings } from "./settings";

const ID = "equalizer";

export class EqualizerRuntime implements AppRuntime<EqualizerSettings> {
  private readonly eq: Equalizer;

  constructor(private readonly app: SceneAppContext) {
    this.eq = new Equalizer(app.rig.ctx);
    app.rig.addInsert(ID, 10, this.eq.input, this.eq.output);
  }

  startup() {
    this.app.rig.setInsertActive(ID, true);
  }

  shutdown() {
    this.app.rig.setInsertActive(ID, false);
  }

  frame(_: FrameContext, s: Readonly<EqualizerSettings>) {
    this.eq.set(s);
  }

  dispose() {
    this.app.rig.removeInsert(ID);
    this.eq.dispose();
  }
}
