/** Event-driven quality control; independent of order payments and completion. */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  FileUploadBuilder,
  LabelBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  ModalBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  type Attachment,
  type Interaction,
  type Message,
  type ModalSubmitInteraction,
} from "discord.js";
import { config } from "../core/config.js";
import { namedEmojiText } from "../core/emojis.js";
import { projectPath } from "../core/state.js";
import { loadOrders, type ServiceOrder } from "../commerce/orderStore.js";
import { serviceConfig } from "../core/serviceConfig.js";

const qc = config.qualityControl;
const prefix = "qc:";
const none = { parse: [] as [] };
const promptLifetimeMs = 60_000;
const promptTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function deletePrompt(message: Message) {
  const timer = promptTimers.get(message.id);
  if (timer) clearTimeout(timer);
  promptTimers.delete(message.id);
  await message.delete().catch(() => undefined);
}

function expirePrompt(message: Message) {
  const timer = setTimeout(() => void deletePrompt(message), promptLifetimeMs);
  timer.unref();
  promptTimers.set(message.id, timer);
}
const file = projectPath("data", "qualityControl.json");
export type QualityRecord = {
  id: string;
  orderId: string;
  channelId: string;
  customer: string;
  designer: string;
  submitter: string;
  price: number;
  product: string;
  images: string[];
  status: "publishing" | "pending" | "approved" | "denied";
  threadId?: string;
  reviewer?: string;
  reason?: string;
  notified?: boolean;
};
type Ledger = Record<string, QualityRecord>;
async function load(): Promise<Ledger> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Ledger;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e;
  }
}
async function save(data: Ledger) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(`${file}.tmp`, JSON.stringify(data, null, 2) + "\n", {
    mode: 0o600,
  });
  await rename(`${file}.tmp`, file);
}
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}
export const qualityCommands = [
  new SlashCommandBuilder()
    .setName("quality")
    .setDescription("Quality assurance for orders")
    .addSubcommand((s) =>
      s
        .setName("control")
        .setDescription("Submit an order for quality control"),
    )
    .toJSON(),
];
function rolesOf(member: Interaction["member"]): string[] {
  const roles = member?.roles;
  return !roles ? [] : Array.isArray(roles) ? roles : [...roles.cache.keys()];
}
export function canReview(
  guild: string | null,
  roles: readonly string[],
  user: string,
  record: Pick<QualityRecord, "designer" | "submitter">,
) {
  return (
    guild === config.guildId &&
    user !== record.designer &&
    user !== record.submitter &&
    (roles.includes(qc.role) || roles.includes(config.roles.executivesBoard))
  );
}
export function canSubmit(
  order: ServiceOrder,
  actor: string,
  roles: readonly string[],
) {
  return (
    !!order.channelId &&
    !!order.designer &&
    order.status !== "closed" &&
    !order.closure &&
    (order.designer === actor || roles.includes(config.roles.executivesBoard))
  );
}
async function orderFor(channelId: string) {
  return Object.values((await loadOrders()).orders).find(
    (o) => o.channelId === channelId && o.status !== "closed" && !o.closure,
  );
}
export function orderPrice(order: ServiceOrder): number | undefined {
  const paid = order.payments.find(
    (p) => p.id === order.paidPaymentId && p.state === "paid",
  );
  return (
    paid ??
    [...order.payments]
      .reverse()
      .find(
        (p) =>
          p.state === "paid" || p.state === "active" || p.state === "preparing",
      )
  )?.price;
}
function input(
  id: string,
  label: string,
  max: number,
  value?: string,
  paragraph = false,
) {
  const b = new TextInputBuilder()
    .setCustomId(id)
    .setStyle(paragraph ? TextInputStyle.Paragraph : TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(max);
  if (value) b.setValue(value.slice(0, max));
  return new LabelBuilder().setLabel(label).setTextInputComponent(b);
}
export function qualityModal(order?: ServiceOrder) {
  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("channel")
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1)
    .setRequired(true);
  const customer = new UserSelectMenuBuilder()
    .setCustomId("customer")
    .setMinValues(1)
    .setMaxValues(1)
    .setRequired(true);
  if (order?.channelId) channel.setDefaultChannels(order.channelId);
  if (order?.owner) customer.setDefaultUsers(order.owner);
  const price = order && orderPrice(order);
  return new ModalBuilder()
    .setTitle("Quality Control")
    .setCustomId(`${prefix}form:${order?.channelId ?? "select"}`)
    .addLabelComponents(
      new LabelBuilder()
        .setLabel("Channel Name")
        .setChannelSelectMenuComponent(channel),
      new LabelBuilder()
        .setLabel("Customer")
        .setUserSelectMenuComponent(customer),
      input(
        "price",
        "Price (Robux)",
        9,
        price === undefined ? undefined : String(price),
      ),
      input("product", "Product", 200, order?.products),
      new LabelBuilder()
        .setLabel("Upload Images")
        .setDescription("1–10 images, up to 8 MB combined.")
        .setFileUploadComponent(
          new FileUploadBuilder()
            .setCustomId("images")
            .setMinValues(1)
            .setMaxValues(10)
            .setRequired(true),
        ),
    );
}
export function parsePrice(value: string) {
  const raw = value.trim();
  if (!/^\d{1,9}$/.test(raw) || Number(raw) > 100_000_000)
    throw new Error("Enter a whole Robux price between 0 and 100,000,000.");
  return Number(raw);
}
export function imageFiles(
  attachments: readonly Pick<
    Attachment,
    "name" | "url" | "size" | "contentType"
  >[],
) {
  if (
    !attachments.length ||
    attachments.length > 10 ||
    attachments.reduce((n, a) => n + a.size, 0) > 8 * 1024 * 1024
  )
    throw new Error("Upload 1–10 images, no more than 8 MB combined.");
  return attachments.map((a, index) => {
    let u: URL;
    try {
      u = new URL(a.url);
    } catch {
      throw new Error("Use PNG, JPG, WebP or GIF image uploads.");
    }
    const ext = /\.(png|jpe?g|webp|gif)$/i.exec(a.name)?.[1]?.toLowerCase();
    if (
      u.protocol !== "https:" ||
      !["cdn.discordapp.com", "media.discordapp.net"].includes(u.hostname) ||
      u.username !== "" ||
      u.password !== "" ||
      u.port !== "" ||
      !/^\/(?:attachments|ephemeral-attachments)\/\d+\/\d+\/[^/]+$/.test(
        u.pathname,
      ) ||
      !ext ||
      (a.contentType != null &&
        !a.contentType.toLowerCase().startsWith("image/")) ||
      !Number.isSafeInteger(a.size) ||
      a.size <= 0
    )
      throw new Error("Use PNG, JPG, WebP or GIF image uploads.");
    return { name: `qc-image-${index + 1}.${ext}`, url: a.url };
  });
}
const clean = (text: string) =>
  text.replace(/@/g, "@\u200b").replace(/[\\`*_~|<>]/g, "\\$&");
export function qualityPayload(r: QualityRecord, initial = false) {
  const c = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Quality Control\n${initial ? `<@&${qc.role}>\n` : ""}**Order:** ${r.orderId}\n**Channel:** <#${r.channelId}>\n**Customer:** <@${r.customer}>\n**Designer:** <@${r.designer}>\n**Price:** ${r.price.toLocaleString("en-US")} R$\n**Product:** ${clean(r.product)}\n**Status:** ${r.status === "publishing" ? "Pending" : r.status[0]!.toUpperCase() + r.status.slice(1)}${r.reviewer ? `\n**Reviewed by:** <@${r.reviewer}>` : ""}${r.reason ? `\n**Reason:** ${clean(r.reason)}` : ""}`,
    ),
  );
  if (r.images.length)
    c.addSeparatorComponents(new SeparatorBuilder()).addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        r.images.map((name) =>
          new MediaGalleryItemBuilder().setURL(`attachment://${name}`),
        ),
      ),
    );
  if (r.status === "pending" || r.status === "publishing")
    c.addSeparatorComponents(new SeparatorBuilder()).addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${prefix}approve:${r.id}`)
          .setLabel("Approve")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`${prefix}deny:${r.id}`)
          .setLabel("Deny")
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  return {
    flags: MessageFlags.IsComponentsV2 as const,
    components: [c],
    allowedMentions: initial ? { parse: [] as [], roles: [qc.role] } : none,
  };
}
export async function handleQualityPrefix(message: Message): Promise<boolean> {
  if (!/^-qc\s*$/i.test(message.content.trim())) return false;
  if (message.guildId !== config.guildId || !message.channel.isSendable())
    return true;
  const order = await orderFor(message.channelId);
  if (
    !order ||
    !canSubmit(
      order,
      message.author.id,
      message.member ? [...message.member.roles.cache.keys()] : [],
    )
  ) {
    const notice = await message.channel.send({
      content: "Use -qc in your claimed order ticket.",
      allowedMentions: none,
    });
    expirePrompt(notice);
    await message.delete().catch(() => undefined);
    return true;
  }
  const prompt = await message.channel.send({
    allowedMentions: none,
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${prefix}open:${order.channelId}:${message.author.id}`)
          .setLabel("Quality Control")
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  });
  expirePrompt(prompt);
  await message.delete().catch(() => undefined);
  return true;
}
export function isQualityInteraction(i: Interaction) {
  return (
    (i.isChatInputCommand() && i.commandName === "quality") ||
    ((i.isButton() || i.isModalSubmit()) && i.customId.startsWith(prefix))
  );
}
async function submit(i: ModalSubmitInteraction, bound: string) {
  const selected = i.fields.getSelectedChannels("channel", true).first()?.id;
  const customer = i.fields.getSelectedUsers("customer", true).first()?.id;
  if (!selected || (bound !== "select" && selected !== bound))
    throw new Error("Select the original order channel.");
  const order = await orderFor(selected);
  if (
    !order ||
    !canSubmit(order, i.user.id, rolesOf(i.member)) ||
    customer !== order.owner
  )
    throw new Error(
      "Select an active order assigned to you and its actual customer.",
    );
  const channel = await i.client.channels.fetch(selected);
  if (
    !channel ||
    channel.type !== ChannelType.GuildText ||
    channel.guildId !== config.guildId ||
    channel.parentId !== serviceConfig.categories[order.service]
  )
    throw new Error("This is not a configured order ticket.");
  const price = parsePrice(i.fields.getTextInputValue("price"));
  const product = i.fields.getTextInputValue("product").trim();
  if (!product || product.length > 200)
    throw new Error("Enter the product name.");
  const images = imageFiles([
    ...i.fields.getUploadedFiles("images", true).values(),
  ]);
  const forum = await i.client.channels.fetch(qc.forum);
  if (
    !forum ||
    forum.type !== ChannelType.GuildForum ||
    forum.guildId !== config.guildId ||
    Object.values(qc.tags).some(
      (id) => !forum.availableTags.some((t) => t.id === id),
    )
  )
    throw new Error("The QA forum or its tags are not configured correctly.");
  return serial(async () => {
    const data = await load();
    if (
      Object.values(data).some(
        (r) =>
          r.orderId === order.id &&
          (r.status === "publishing" || r.status === "pending"),
      )
    )
      throw new Error(
        "This order already has a pending QA submission. Contact management if its post is missing.",
      );
    const current = await orderFor(selected);
    if (
      !current ||
      !canSubmit(current, i.user.id, rolesOf(i.member)) ||
      current.owner !== customer ||
      current.designer !== order.designer
    )
      throw new Error("Order assignment changed. Open the form again.");
    const r: QualityRecord = {
      id: i.id,
      orderId: order.id,
      channelId: selected,
      customer: order.owner,
      designer: order.designer!,
      submitter: i.user.id,
      price,
      product,
      images: images.map((a) => a.name),
      status: "publishing",
    };
    data[r.id] = r;
    await save(data);
    // Save before posting. An ambiguous HTTP failure must not create a duplicate.
    const thread = await forum.threads.create({
      name: `QC • ${order.id} • ${product}`.slice(0, 100),
      appliedTags: [qc.tags.pending],
      message: {
        ...qualityPayload(r, true),
        files: images.map(
          (a) => new AttachmentBuilder(a.url, { name: a.name }),
        ),
      },
    });
    r.threadId = thread.id;
    r.status = "pending";
    await save(data);
    return thread.id;
  });
}
async function review(
  i: ModalSubmitInteraction | import("discord.js").ButtonInteraction,
  id: string,
  decision: "approved" | "denied",
  reason?: string,
) {
  return serial(async () => {
    const data = await load();
    const r = data[id];
    if (!r || !canReview(i.guildId, rolesOf(i.member), i.user.id, r))
      throw new Error(
        "Only Quality Assurance or Executive Board reviewers may review another designer's work.",
      );
    const thread = i.channel;
    if (
      !thread?.isThread() ||
      thread.parentId !== qc.forum ||
      thread.guildId !== config.guildId ||
      thread.id !== r.threadId
    )
      throw new Error("Review must be made in the original QA forum post.");
    if (r.status !== "pending")
      throw new Error(
        "This QA submission has already been reviewed or requires manual recovery.",
      );
    if (decision === "denied" && !reason?.trim())
      throw new Error("A denial reason is required.");
    // Persist decision first; if a Discord operation fails, the decision remains auditable.
    r.status = decision;
    r.reviewer = i.user.id;
    if (reason) r.reason = reason;
    await save(data);
    const failures: string[] = [];
    try {
      await thread.setAppliedTags([
        ...thread.appliedTags.filter(
          (t) => !(Object.values(qc.tags) as string[]).includes(t),
        ),
        qc.tags[decision],
      ]);
    } catch {
      failures.push("forum tag");
    }
    try {
      const starter = await thread.fetchStarterMessage();
      if (!starter) throw new Error("Missing starter");
      await starter.edit(qualityPayload(r));
    } catch {
      failures.push("forum message");
    }
    try {
      if (decision === "approved") {
        const ch = await i.client.channels.fetch(r.channelId);
        if (
          !ch ||
          ch.type !== ChannelType.GuildText ||
          ch.guildId !== config.guildId
        )
          throw new Error("Missing order channel");
        await ch.send({
          content: `${namedEmojiText("tos", "✅")} Quality Assurance has been **Approved** by <@${i.user.id}>.`,
          allowedMentions: none,
        });
      } else {
        const designer = await i.client.users.fetch(r.designer);
        await designer.send({
          content: `# Package Denied\nYour [Quality Control](https://discord.com/channels/${config.guildId}/${thread.id}) has been denied for ${clean(reason!)}.`,
          allowedMentions: none,
        });
      }
      r.notified = true;
      await save(data);
    } catch {
      failures.push(
        decision === "approved" ? "order notification" : "designer DM",
      );
    }
    if (failures.length)
      console.warn(
        `QC ${r.id}: ${decision} saved; manual follow-up needed for ${failures.join(", ")}.`,
      );
    return failures.length
      ? `Quality Control ${decision}. Manual follow-up needed: ${failures.join(", ")}.`
      : `Quality Control ${decision}.`;
  });
}
export async function handleQualityInteraction(i: Interaction): Promise<void> {
  if (i.guildId !== config.guildId) return;
  if (i.isChatInputCommand()) {
    const order = await orderFor(i.channelId);
    if (
      !rolesOf(i.member).includes(config.roles.creativeTeam) &&
      !rolesOf(i.member).includes(config.roles.executivesBoard) &&
      (!order || !canSubmit(order, i.user.id, rolesOf(i.member)))
    ) {
      await i.reply({
        content: "Only Creative Team or Executive Board can submit QC.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await i.showModal(
      qualityModal(
        order && canSubmit(order, i.user.id, rolesOf(i.member))
          ? order
          : undefined,
      ),
    );
    return;
  }
  if (!i.isButton() && !i.isModalSubmit()) return;
  const [, action, id, owner] = i.customId.split(":");
  if (!id) return;
  const respond = (content: string) =>
    i.deferred
      ? i.editReply({ content, allowedMentions: none })
      : i.reply({
          content,
          flags: MessageFlags.Ephemeral,
          allowedMentions: none,
        });
  try {
    if (action === "open" && i.isButton()) {
      const order = await orderFor(id);
      if (
        i.user.id !== owner ||
        i.channelId !== id ||
        !order ||
        !canSubmit(order, i.user.id, rolesOf(i.member))
      )
        throw new Error("Only the submitting designer can open this form.");
      await i.showModal(qualityModal(order));
      await deletePrompt(i.message);
      return;
    }
    if (action === "form" && i.isModalSubmit()) {
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const thread = await submit(i, id);
      await respond(`Quality Control submitted: <#${thread}>.`);
      return;
    }
    if (action === "deny" && i.isButton()) {
      const r = (await load())[id];
      if (
        !r ||
        r.status !== "pending" ||
        i.channelId !== r.threadId ||
        !canReview(i.guildId, rolesOf(i.member), i.user.id, r)
      )
        throw new Error("You cannot review this submission.");
      await i.showModal(
        new ModalBuilder()
          .setTitle("Deny Quality Control")
          .setCustomId(`${prefix}denial:${id}`)
          .addLabelComponents(
            input("reason", "Reason for Denial", 1000, undefined, true),
          ),
      );
      return;
    }
    if (
      (action === "approve" && i.isButton()) ||
      (action === "denial" && i.isModalSubmit())
    ) {
      const reason = i.isModalSubmit()
        ? i.fields.getTextInputValue("reason").trim()
        : undefined;
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      await respond(
        await review(
          i,
          id,
          action === "approve" ? "approved" : "denied",
          reason,
        ),
      );
    }
  } catch (e) {
    // Never echo arbitrary API errors (may include signed attachment URLs).
    console.warn(`QC ${action}: ${e instanceof Error ? e.name : "Error"}`);
    const msg =
      e instanceof Error &&
      e.name === "Error" &&
      !/https?:|token|cookie/i.test(e.message)
        ? e.message
        : "Unable to process Quality Control. Check the QA forum and contact management.";
    await respond(msg.slice(0, 500));
  }
}
