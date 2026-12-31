import { createHash } from "node:crypto";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export const named = (name, data) => name + "-" + hash(data).slice(0, 20) + ".js";
export const pins = {
  client: "0baeeeb83c7cd5f5cc1869c34d1c9fa84dfa44a91d6ab012e4f03c1a7a45d860",
  authority: "19857b65aeac8ecb9aee17b60d4f5950c878c40b103da4192f5f0e8a01bca98e",
  navigation: "d8f3f7aafdb6854286e847a21cb74501d8b0d553f4d8a7149b6cfe31c1dac571",
};
