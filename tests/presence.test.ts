import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  countSourceLines,
  createPresenceCycle,
  presenceIntervalMs,
} from "../src/core/presence.js";

test("presence counts nested code files with correct line endings and ignores non-code files", () => {
  const root = mkdtempSync(join(tmpdir(), "divine-presence-"));
  try {
    mkdirSync(join(root, "nested"));
    writeFileSync(join(root, "index.ts"), "one\ntwo\n");
    writeFileSync(join(root, "nested", "extra.ts"), "three\r\n\r\nfour");
    writeFileSync(join(root, "empty.ts"), "");
    writeFileSync(join(root, "README.md"), "not code\n");
    assert.equal(countSourceLines(root), 5);
    assert.ok(countSourceLines() > 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("presence rotates in requested order, repeats, and formats line count", () => {
  const next = createPresenceCycle(12345);
  assert.deepEqual(Array.from({ length: 4 }, next), [
    "Creativity Without Limits",
    "Running off of 12,345 lines of code",
    "You must be interested?",
    "Creativity Without Limits",
  ]);
  assert.equal(presenceIntervalMs, 60_000);
  const fallback = createPresenceCycle(null);
  fallback();
  assert.equal(fallback(), "Running off of code");
});
