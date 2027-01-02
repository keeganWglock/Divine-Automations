import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { type ChatInputCommandInteraction } from "discord.js";
import {
  handleShowcaseCommand,
  renderShowcase,
  showcaseCommands,
} from "../src/features/showcase.ts";

test("showcase registers the original six attachment options", () => {
  const command = showcaseCommands[0];
  assert.equal(command?.name, "showcase");
  assert.deepEqual(
    command?.options?.map((o) => [o.name, "required" in o && !!o.required]),
    [
      ["shirt1", true],
      ["shirt2", true],
      ["shirt3", true],
      ["pants1", true],
      ["pants2", false],
      ["pants3", false],
    ],
  );
});

test("showcase rejects two pants templates without deferring", async () => {
  const replies: unknown[] = [];
  const interaction = {
    options: {
      getAttachment: (name: string) =>
        name === "pants2" ? { name: "pants.png" } : null,
    },
    reply: async (payload: unknown) => {
      replies.push(payload);
    },
    deferReply: async () => {
      throw new Error("Invalid options must not defer");
    },
  } as unknown as ChatInputCommandInteraction;
  await handleShowcaseCommand(interaction);
  assert.equal(replies.length, 1);
  assert.match(JSON.stringify(replies[0]), /Two templates are not supported/);
});

test("renders all three sets at their original front/back locations", async () => {
  const make = (background: string) =>
    sharp({ create: { width: 585, height: 559, channels: 3, background } })
      .png()
      .toBuffer();
  const [red, green, blue, yellow, cyan, magenta] = await Promise.all([
    make("#ff0000"),
    make("#00ff00"),
    make("#0000ff"),
    make("#ffff00"),
    make("#00ffff"),
    make("#ff00ff"),
  ]);
  const result = await renderShowcase(
    [red, green, blue],
    [yellow, cyan, magenta],
  );
  const { data, info } = await sharp(result)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 852);
  assert.equal(info.height, 600);
  const pixel = (x: number, y: number) =>
    Array.from(
      data.subarray(
        (y * info.width + x) * info.channels,
        (y * info.width + x) * info.channels + 3,
      ),
    );
  for (const [x, shirt, pants] of [
    [100, [255, 0, 0], [255, 255, 0]],
    [382, [0, 255, 0], [0, 255, 255]],
    [664, [0, 0, 255], [255, 0, 255]],
  ] as const) {
    assert.deepEqual(pixel(x, 100), [...shirt]);
    assert.deepEqual(pixel(x, 350), [...shirt]);
    assert.deepEqual(pixel(x, 250), [...pants]);
    assert.deepEqual(pixel(x, 500), [...pants]);
  }
});
