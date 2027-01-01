import { createHash } from "node:crypto";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export const named = (name, data) => name + "-" + hash(data).slice(0, 20) + ".js";
export const pins = {
  client: "f5268a1616710081423ce5386b6a4d3e4af353fafa69c8df2addaa1becc1f34b",
  authority: "1d9fa5a05538d4d2b725c7d4e8b3906fc2a4599ed26850791404562d971a3edf",
  navigation: "d8f3f7aafdb6854286e847a21cb74501d8b0d553f4d8a7149b6cfe31c1dac571",
};
