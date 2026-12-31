import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import assert from "node:assert/strict";
const run = promisify(execFile);
// Build privately. No shell, inherited owner, timestamp, host paths or server overlay.
export async function pack(entries) {
  const cwd = await mkdtemp(join(tmpdir(), "valley-static-"));
  try {
    for (const [file, body] of entries) {
      assert.match(file, /^[a-zA-Z0-9._/-]+$/);
      assert.ok(!file.startsWith("/") && !file.includes(".."));
      const path = join(cwd, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, body, { mode: 0o600, flag: "wx" });
    }
    const { stdout: bytes } = await run(
      "tar",
      [
        "--format=ustar",
        "--owner=0",
        "--group=0",
        "--numeric-owner",
        "--mtime=@0",
        "--mode=0600",
        "-cf",
        "-",
        "--",
        ...entries.keys(),
      ],
      {
        cwd,
        timeout: 30000,
        maxBuffer: 16000000,
        encoding: "buffer",
        env: { PATH: process.env.PATH, LC_ALL: "C" },
      },
    );
    return gzipSync(bytes, { level: 6 });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
