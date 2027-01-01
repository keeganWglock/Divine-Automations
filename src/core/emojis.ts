/**
 * Purpose: Defines custom emoji names and synchronizes emoji assets with the guild.
 * Edit: Add names to emojiNames and matching files under assets/emojis.
 * Stability: Medium: sync can change guild emojis at startup.
 * Data: assets/emojis/ and synced IDs in data/state.json.
 * Debug: Check missing file or guild emoji capacity when sync fails.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Guild, GuildEmoji } from "discord.js";
import { projectPath } from "./state.js";

// Add a name here and a matching PNG in assets/emojis to sync a new custom emoji.
export const emojiNames = [
  "document",
  "clipboard",
  "tos",
  "announcement",
  "celebration",
  "info",
  "dashboard",
  "code",
  "gift",
  "purchase",
  "package",
  "ticket",
  "support",
  "design",
  "branding",
  "clothing",
  "liveries",
  "graphics",
  "personnel",
  "booster",
  "globe",
  "affiliate",
  "careers",
  "payment",
  "review",
  "approved",
  "denied",
  "warning",
  "order",
  "queue",
  "pending",
  "inprogress",
  "revision",
  "portfolio",
  "palette",
  "attachment",
  "preview",
  "quality",
  "delivery",
  "download",
  "contact",
  "settings",
  "pricing",
  "star",
  "divine",
] as const;

export type EmojiName = (typeof emojiNames)[number];

export type AppEmoji = {
  id: string;
  name: string;
  animated?: boolean;
};

export type EmojiMap = Partial<Record<EmojiName, AppEmoji>>;

const emojiDir = projectPath("assets", "emojis");

/** Format a synced custom emoji for use in Discord message text. */
export function emojiMention(emoji?: AppEmoji): string {
  return emoji ? `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>` : "";
}

/** Return the emoji data accepted by Discord button and select components. */
export function componentEmoji(emoji?: AppEmoji): AppEmoji | undefined {
  return emoji ? { id: emoji.id, name: emoji.name, animated: emoji.animated } : undefined;
}

// Existing guild emojis and app-level fallbacks are keyed by name, never by the old server's IDs.
const current: Record<string, AppEmoji> = {};
export function rememberEmoji(emoji: GuildEmoji | { id: string; name: string | null; animated?: boolean | null }) {
  if (!emoji.name) return;
  current[emoji.name] = { id: emoji.id, name: emoji.name, animated: emoji.animated ?? false };
}
export function namedEmoji(name: string, fallback: string): AppEmoji | string {
  return componentEmoji(current[name]) ?? fallback;
}
export function namedEmojiText(name: string, fallback: string) {
  return emojiMention(current[name]) || fallback;
}
export async function syncGuildEmojis(guild: Guild): Promise<EmojiMap> {
  await guild.emojis.fetch();
  for (const emoji of guild.emojis.cache.values()) rememberEmoji(emoji);
  const files = new Map((await readdir(emojiDir)).filter(file => /\.(png|gif|webp|jpe?g)$/i.test(file)).map(file => [path.parse(file).name, file]));
  const app = guild.client.application?.emojis;
  let appAvailable = false;
  if (app) { try { await app.fetch(); appAvailable = true; } catch { console.warn("Application emoji lookup unavailable."); } }
  for (const name of emojiNames) {
    if (current[name]) continue;
    const existing = appAvailable && app ? app.cache.find(e => e.name === name) : undefined;
    if (existing) { rememberEmoji(existing); continue; }
    const file = files.get(name);
    if (!file) continue;
    const attachment = await readFile(path.join(emojiDir, file));
    try { rememberEmoji(await guild.emojis.create({ attachment, name, reason: "Upload Divine emoji pack" })); }
    catch (error) {
      if (appAvailable && app) { try { rememberEmoji(await app.create({ attachment, name })); continue; } catch { /* Report below. */ } }
      console.warn(`Could not upload emoji ${name}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
  return Object.fromEntries(emojiNames.filter(name => current[name]).map(name => [name, current[name]])) as EmojiMap;
}
