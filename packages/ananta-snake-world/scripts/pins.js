import { createHash } from "node:crypto";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export const named = (name, data) => name + "-" + hash(data).slice(0, 20) + ".js";
export const pins = {
  client: "febac76412820c60789b457e1af8f04af300f4e3856ec49d65f495a0f70ab216",
  authority: "35afaaf630db8260900938d90763b9b53cbebd92a6cdaa2252b91d78eef39b82",
  navigation: "d8f3f7aafdb6854286e847a21cb74501d8b0d553f4d8a7149b6cfe31c1dac571",
};
