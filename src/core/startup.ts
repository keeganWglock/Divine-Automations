/** Wait briefly for optional provisioning, without cancelling the original task. */
export async function waitForOptionalStartup(
  task: Promise<void>,
  timeoutMs: number,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task.then(() => true),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Prefer the documented token; keep compatibility with the old migration typo. */
export function resolveDiscordToken(
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  return (
    env.DISCORD_TOKEN?.trim() ||
    env.DISCODD_TOKEN?.trim() ||
    env.BOT_TOKEN?.trim() ||
    undefined
  );
}
