/**
 * Purpose: Builds the main dashboard and routes its information menu.
 * Edit: Edit text, buttons, and menu IDs here; keep index.ts routing aligned.
 * Stability: Medium: component IDs must match interaction routing.
 * Data: Dashboard message ID in data/state.json.
 * Debug: Check selected index key and panel message ID.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  type GuildTextBasedChannel,
  type Message,
  type SendableChannels,
} from "discord.js";
import { appendFooter, footerFiles, artwork, artworkFiles } from "../core/branding.js";
import { config } from "../core/config.js";
import { componentEmoji, emojiMention, type EmojiMap } from "../core/emojis.js";

// Component IDs are part of Discord's posted messages; keep routing in index.ts aligned.
export const dashboardIds = {
  support: "rd:dash:support",
  careers: "rd:dash:careers",
  index: "rd:dash:index",
} as const;


// Menu labels and destinations for the dashboard's information selector.
export const informationIndex = {
  regulations: {
    label: "Regulations",
    description: "View the server regulations.",
    emoji: "clipboard",
  },
  terms: {
    label: "Terms Of Service",
    description: "View the Terms of Service.",
    emoji: "tos",
  },
  privacy: {
    label: "Privacy Policy",
    description: "View the Privacy Policy.",
    emoji: "info",
  },
} as const;

/** Build the dashboard message, buttons, and information selector. */
export function buildDashboardPayload(emojis: EmojiMap) {

  const brandEmoji = emojiMention(emojis.divine);
  const welcome = `Welcome to **${config.brand.name}**. We create custom design work and focus on bringing your imagination to life.`;

  const container = new ContainerBuilder()
    .clearAccentColor()
    .addMediaGalleryComponents(...artwork(config.assets.dashboardBanner))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(brandEmoji ? `${brandEmoji} ${welcome}` : welcome),
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        withEmoji(
          new ButtonBuilder()
            .setCustomId(dashboardIds.support)
            .setLabel("Contact Support")
            .setStyle(ButtonStyle.Primary),
          emojis.support,
        ),
        withEmoji(
          new ButtonBuilder()
            .setCustomId(dashboardIds.careers)
            .setLabel("Careers")
            .setStyle(ButtonStyle.Secondary),
          emojis.careers,
        ),
        withEmoji(
          new ButtonBuilder()
            .setLabel("Roblox Group")
            .setStyle(ButtonStyle.Link)
            .setURL(config.links.robloxGroup),
          emojis.personnel,
        ),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(dashboardIds.index)
          .setPlaceholder("Information Index")
          .addOptions(
            Object.entries(informationIndex).map(([value, item]) => {
              const emoji = componentEmoji(emojis[item.emoji]);
              return {
                label: item.label,
                description: item.description,
                value,
                ...(emoji ? { emoji } : {}),
              };
            }),
          ),
      ),
    );

  appendFooter(container);
  return {
    flags: [MessageFlags.IsComponentsV2] as const,
    components: [container],
    files: [...artworkFiles(config.assets.dashboardBanner), ...footerFiles()],
  };
}

/** Send a new dashboard message in the configured channel. */
export async function publishDashboard(
  channel: SendableChannels,
  emojis: EmojiMap,
): Promise<Message> {
  return channel.send(buildDashboardPayload(emojis));
}

/** Edit an existing dashboard message or publish a replacement. */
export async function refreshDashboard(
  channel: GuildTextBasedChannel,
  emojis: EmojiMap,
  messageId?: string,
): Promise<Message> {
  if (messageId) {
    try {
      const existing = await channel.messages.fetch(messageId);
      return existing.edit({...buildDashboardPayload(emojis), attachments: []});
    } catch {
      // The saved message is gone, so post a replacement.
    }
  }

  return publishDashboard(channel, emojis);
}

/** Reset the menu after a user selects an information page. */
export async function resetDashboardSelect(message: Message, emojis: EmojiMap): Promise<void> {
  await message.edit({...buildDashboardPayload(emojis), attachments: []});
}

/** Attach a custom emoji to a dashboard button when available. */
function withEmoji(button: ButtonBuilder, emoji?: EmojiMap[keyof EmojiMap]) {
  const resolved = componentEmoji(emoji);
  return resolved ? button.setEmoji(resolved) : button;
}
