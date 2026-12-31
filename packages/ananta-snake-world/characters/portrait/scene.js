import { contour } from "./rim.js";
import { refine } from "./profile.js";

export function portraits(art) {
  const roots = [...art.guides.map((g) => g.snake), art.turtle.root];
  const restore = roots.flatMap((root, i) => [contour(root, i, 0), contour(root, i, 1)]);
  restore.push(refine(art.guides[3].skull));
  const { dispose } = art;
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    for (const close of restore) close();
    dispose();
  };
}
