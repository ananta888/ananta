import { createHash } from "node:crypto";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export const named = (name, data) => name + "-" + hash(data).slice(0, 20) + ".js";
export const pins = {
  client: "fa301744afc165740269c80e4b053fc86fc66ec0315d188217b09dc5b8950e74",
  authority: "841719a921f61641e5110b527eb587d0d08cee251c17233edfab35087ff590f6",
  navigation: "d8f3f7aafdb6854286e847a21cb74501d8b0d553f4d8a7149b6cfe31c1dac571",
};
