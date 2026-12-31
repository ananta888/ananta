import { readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { hash } from "./pins.js";
import assert from "node:assert/strict";
import { bakeShell } from "../characters/horizon/bake.js";
// Content hashes, filenames and sizes only. No copies of the original rigs.
export const cast = {
  ananta: {
    name: "valley-ananta-556dbfbd35e6ca2b7d78.glb",
    integrity: "sha256-VW2/vTXmyit9eAUVeilbF2oxfwFdls7OHS/cz0TuAQc=",
    bytes: 2170148,
  },
  luna: {
    name: "valley-luna-4959f3b6f20670a63002.glb",
    integrity: "sha256-SVnztvIGcKYwAuTRYsp+VbdQ4V4qPgjEup4UtESwPhQ=",
    bytes: 2163752,
  },
  infinity: {
    name: "valley-infinity-814495db0c91bdf6e966.glb",
    integrity: "sha256-gUSV2wyRvfbpZlq8A2SDprspEmBEcStHUn1oS2oNEi8=",
    bytes: 1769952,
  },
  turtle: {
    name: "valley-turtle-ba6f1cb08e21862d0310.glb",
    integrity: "sha256-um8csI4hhi0DEEH2GuiZl4BlBBACocyBEvUcquQENtw=",
    bytes: 3562340,
  },
  guardian: {
    name: "valley-guardian-089b0e2b07c646be5c61.glb",
    integrity: "sha256-CJsOKwfGRr5cYYR4MpxV5OiVLNDt2xnAuB+B+a1H7Uc=",
    bytes: 2082120,
  },
  fit: {
    name: "valley-fit-dd344b1d24bdc09c7fb1.bin",
    integrity: "sha256-3TRLHSS9wJx/sV2nuc+d5P2wsw7dYHwhCCP9zbaI0d0=",
    bytes: 223080,
  },
};

export async function verifiedShell() {
  const dir = process.env.ASW_CAST_DIR;
  assert.ok(dir && isAbsolute(dir), "ASW_CAST_DIR must point to the approved offline character assets");
  let turtle;
  for (const [role, { name, integrity, bytes }] of Object.entries(cast)) {
    const body = await readFile(join(dir, name));
    assert.equal(body.length, bytes, role);
    assert.equal("sha256-" + Buffer.from(hash(body), "hex").toString("base64"), integrity, role);
    if (role === "turtle") turtle = body;
  }
  const result = await bakeShell(turtle);
  assert.equal(result.digest, "4dde6d5f900233abef393d3dd59f361ab5754f1b91984bb1a501936521265ee6");
  return result.packed;
}
