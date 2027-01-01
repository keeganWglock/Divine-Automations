import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "../src/core/config.js";
import { buildDashboardPayload } from "../src/features/dashboard.js";
import { buildVerificationPayload } from "../src/features/verification.js";
import { buildAffiliatesPayload } from "../src/features/affiliates.js";
import { marketplacePanel } from "../src/features/marketplace.js";
import { reviewPanel } from "../src/features/reviews.js";
import {
  careersPayload,
  packerPanelPayload,
} from "../src/features/applications.js";
import { servicesPayload } from "../src/embeds/services.js";
import {
  emojiCommands,
  emojiUploadAllowed,
  uploadEmojiName,
  validateEmojiAttachment,
} from "../src/features/emojiUpload.js";
import { namedEmojiText, rememberEmoji } from "../src/core/emojis.js";
test("Divine panels are valid without banner files and use the new server IDs", () => {
  const panels = [
    buildDashboardPayload({}),
    buildVerificationPayload({}),
    buildAffiliatesPayload({}),
    marketplacePanel(),
    reviewPanel(),
    careersPayload(),
    packerPanelPayload(),
    servicesPayload(),
  ];
  for (const p of panels) {
    assert.deepEqual(p.files, []);
    assert.doesNotMatch(
      JSON.stringify(p.components.map((c) => c.toJSON())),
      /attachment:\/\/DD_/,
    );
  }
  assert.equal(config.channels.dashboard, "1588385473166835733");
  assert.equal(config.roles.executivesBoard, "1588380377360236635");
  assert.equal(config.applications.employeeRoles.length, 4);
  assert.equal(config.applications.designerRoles.length, 6);
  assert.equal(config.applications.packerRoles.length, 4);
});
test("emoji upload command accepts up to ten attachments and requires the executive board in this guild", () => {
  const options = emojiCommands[0]!.options![0]!;
  assert.equal(options.name, "upload");
  assert.equal(
    emojiUploadAllowed({
      guildId: config.guildId,
      member: { roles: [config.roles.executivesBoard] },
    } as never),
    true,
  );
  assert.equal(
    emojiUploadAllowed({
      guildId: config.guildId,
      member: { roles: [config.roles.manager] },
    } as never),
    false,
  );
  assert.equal(
    emojiUploadAllowed({
      guildId: "other",
      member: { roles: [config.roles.executivesBoard] },
    } as never),
    false,
  );
  assert.equal(uploadEmojiName("My Star!.png"), "my_star");
  assert.equal(
    validateEmojiAttachment({
      name: "star.png",
      size: 100,
      url: "https://cdn.discordapp.com/attachments/1/2/star.png",
    }),
    "star",
  );
  assert.throws(() =>
    validateEmojiAttachment({
      name: "star.png",
      size: 300000,
      url: "https://cdn.discordapp.com/attachments/1/2/star.png",
    }),
  );
  assert.throws(() =>
    validateEmojiAttachment({
      name: "star.png",
      size: 100,
      url: "https://example.com/attachments/1/2/star.png",
    }),
  );
  rememberEmoji({ id: "100000000000000010", name: "star" });
  assert.equal(namedEmojiText("star", "⭐"), "<:star:100000000000000010>");
});

test("optional startup sync does not block startup while Discord delays emoji requests", async () => {
  const { waitForOptionalStartup } = await import("../src/core/startup.js");
  let complete!: () => void;
  const pending = new Promise<void>((resolve) => {
    complete = resolve;
  });
  assert.equal(await waitForOptionalStartup(pending, 5), false);
  complete();
  assert.equal(await waitForOptionalStartup(pending, 100), true);
});

test("status sync tries guild uploads first and falls back to application emojis", async () => {
  const { Collection } = await import("discord.js");
  const { syncStatusIcons } = await import("../src/commerce/orders.js");
  const existing = { name: "rd_opened_1", id: "100000000000000011" };
  const appCache = new Collection<string, { name: string; id: string }>();
  const guildCache = new Collection([[existing.id, existing]]);
  let guildUploads = 0;
  let applicationFetches = 0;
  const applicationUploads: string[] = [];
  await syncStatusIcons({
    emojis: {
      cache: guildCache,
      fetch: async () => guildCache,
      create: async () => {
        guildUploads++;
        throw Error("guild emoji limit");
      },
    },
    client: {
      application: {
        emojis: {
          cache: appCache,
          fetch: async () => {
            applicationFetches++;
            return appCache;
          },
          create: async ({ name }: { name: string }) => {
            applicationUploads.push(name);
            const item = {
              name,
              id: String(
                100000000000000020n + BigInt(applicationUploads.length),
              ),
            };
            appCache.set(item.id, item);
            return item;
          },
        },
      },
    },
  } as never);
  assert.equal(guildUploads, 8);
  assert.equal(applicationFetches, 1);
  assert.equal(applicationUploads.length, 8);
  assert.ok(applicationUploads.includes("rd_closed_3"));
  assert.ok(!applicationUploads.includes("rd_opened_1"));
});

test("boosted guild gets missing emojis including the Divine logo even when an application copy exists", async () => {
  const { Collection } = await import("discord.js");
  const { syncGuildEmojis } = await import("../src/core/emojis.js");
  const existing = { id: "100000000000000030", name: "document" };
  const guildCache = new Collection([[existing.id, existing]]);
  const appCache = new Collection([
    ["100000000000000031", { id: "100000000000000031", name: "divine" }],
  ]);
  const uploads: string[] = [];
  const guild = {
    emojis: {
      cache: guildCache,
      fetch: async () => guildCache,
      create: async ({
        name,
        attachment,
      }: {
        name: string;
        attachment: Buffer;
      }) => {
        assert.ok(attachment.length > 0 && attachment.length <= 256 * 1024);
        uploads.push(name);
        const emoji = {
          id: String(100000000000000100n + BigInt(uploads.length)),
          name,
        };
        guildCache.set(emoji.id, emoji);
        return emoji;
      },
    },
    client: {
      application: { emojis: { cache: appCache, fetch: async () => appCache } },
    },
  } as never;
  const result = await syncGuildEmojis(guild);
  assert.equal(result.document?.id, existing.id);
  assert.ok(uploads.includes("divine"));
  assert.notEqual(result.divine?.id, "100000000000000031");
  assert.ok(!uploads.includes("document"));
  const count = uploads.length;
  await syncGuildEmojis(guild);
  assert.equal(uploads.length, count);
});

test("Discord token resolution accepts documented and legacy keys without blank values taking precedence", async () => {
  const { resolveDiscordToken } = await import("../src/core/startup.js");
  assert.equal(
    resolveDiscordToken({
      DISCORD_TOKEN: " correct ",
      DISCODD_TOKEN: "legacy",
      BOT_TOKEN: "fallback",
    }),
    "correct",
  );
  assert.equal(
    resolveDiscordToken({ DISCORD_TOKEN: " ", DISCODD_TOKEN: " legacy " }),
    "legacy",
  );
  assert.equal(resolveDiscordToken({ BOT_TOKEN: " fallback " }), "fallback");
  assert.equal(resolveDiscordToken({ DISCORD_TOKEN: " " }), undefined);
});
