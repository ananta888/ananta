import { articulate } from "./jaw.js";
import { bodyDetail } from "./detail.js";
import { envelope } from "./envelope.js";

// Isolated review entry. Existing joined-room traffic supplies no phoneme
// amplitudes. Keep the mouth neutral until an authorized adapter binds it.
export function performanceRig(art, camera) {
  const [ananta] = art.guides;
  const mouth = articulate(ananta.skull),
    bodies = art.guides.map(bodyDetail);
  let cues = null,
    dead = false,
    latest = -1;
  const { prepare, dispose } = art;
  art.bindVoice = (generation) => {
    if (dead) throw Error("Figur geschlossen");
    if (generation <= latest) throw Error("Veraltete Generation");
    const current = envelope(generation);
    cues?.revoke();
    mouth.set(0);
    cues = current;
    latest = generation;
    return {
      push: current.push,
      revoke() {
        current.revoke();
        if (cues === current) mouth.set(0);
      },
    };
  };
  art.prepare = (renderer, view, t) => {
    camera.updateMatrixWorld();
    const h = renderer.domElement?.height;
    if (h > 0) for (const body of bodies) body.select(camera, h);
    mouth.set(!view.still && cues ? cues.value(t) : 0);
    prepare(renderer, view, t);
  };
  art.dispose = () => {
    if (dead) return;
    dead = true;
    cues?.revoke();
    mouth.dispose();
    for (const body of bodies) body.dispose();
    dispose();
  };
}
