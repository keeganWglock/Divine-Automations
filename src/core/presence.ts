import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ActivityType, type ClientUser } from "discord.js";

const sourceDirectory = fileURLToPath(new URL("../", import.meta.url));
const sourceFile = /\.(?:[cm]?[jt]s|[jt]sx)$/i;
export const presenceIntervalMs = 60_000;

/** Physical source lines, including comments and blank lines, but not tests or dependencies. */
export function countSourceLines(directory = sourceDirectory): number {
  let total = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      total += countSourceLines(path);
    } else if (entry.isFile() && sourceFile.test(entry.name)) {
      const content = readFileSync(path, "utf8");
      if (content.length) {
        total +=
          content.split(/\r\n|\n|\r/).length -
          (/[\r\n]$/.test(content) ? 1 : 0);
      }
    }
  }
  return total;
}

export function createPresenceCycle(lines: number | null): () => string {
  const statuses = [
    "Creativity Without Limits",
    lines === null
      ? "Running off of code"
      : `Running off of ${lines.toLocaleString("en-US")} lines of code`,
    "You must be interested?",
  ];
  let index = 0;
  return () => {
    const status = statuses[index]!;
    index = (index + 1) % statuses.length;
    return status;
  };
}

export function startRotatingPresence(user: ClientUser): void {
  let lines: number | null = null;
  try {
    lines = countSourceLines();
    console.log(`Presence source line count: ${lines}`);
  } catch (error) {
    console.warn("Unable to count source lines for presence:", error);
  }
  const next = createPresenceCycle(lines);
  const publish = () => {
    const text = next();
    try {
      user.setPresence({
        status: "online",
        activities: [{ type: ActivityType.Custom, name: text, state: text }],
      });
    } catch (error) {
      console.warn("Unable to update bot presence:", error);
    }
  };
  publish();
  setInterval(publish, presenceIntervalMs).unref();
}
