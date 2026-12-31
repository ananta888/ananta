import { timberline } from "./rim.js";
import { beyondBend, valleySides } from "./downstream.js";
import { exchange } from "./current.js";

export function estuary(scene, art) {
  const channel = scene.getObjectByName("Bachnetz"),
    bank = scene.getObjectByName("Talausgang");
  const river = channel.geometry,
    rock = bank.geometry;
  const clear = exchange(scene.getObjectByName("Spiegelsee").material, channel.material);
  channel.geometry = beyondBend(river);
  bank.geometry = valleySides(rock);
  const grove = timberline(bank.geometry);
  scene.add(grove);
  const { dispose } = art;
  let ended = false;
  art.dispose = () => {
    if (ended) return;
    ended = true;
    scene.remove(grove);
    grove.geometry.dispose();
    grove.material.dispose();
    clear();
    channel.geometry.dispose();
    bank.geometry.dispose();
    channel.geometry = river;
    bank.geometry = rock;
    dispose();
  };
}
