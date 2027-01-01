/** Executive-only bulk guild emoji upload. Guild uploads persist on Discord. */
import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction, type Attachment } from "discord.js";
import { config } from "../core/config.js";
import { rememberEmoji, type EmojiMap } from "../core/emojis.js";
const LIMIT = 256 * 1024;
const COUNT = 10;
export const emojiCommands = [new SlashCommandBuilder().setName("emoji").setDescription("Manage Divine server emojis").addSubcommand(sub => {
  sub.setName("upload").setDescription("Upload up to ten image files as server emojis");
  for (let i=1;i<=COUNT;i++) sub.addAttachmentOption(o=>o.setName(`file${i}`).setDescription(`Emoji image ${i}; filename becomes its name`).setRequired(i===1));
  return sub;
}).toJSON()];
export function emojiUploadAllowed(i: Pick<ChatInputCommandInteraction,"guildId"|"member">) {
  const roles=i.member?.roles;
  return !!config.guildId && i.guildId===config.guildId && !!roles && (Array.isArray(roles)?roles.includes(config.roles.executivesBoard):roles.cache.has(config.roles.executivesBoard));
}
export function uploadEmojiName(filename: string) {
  const name=filename.replace(/\.[^.]+$/," ").trim().toLowerCase().replace(/[^a-z0-9_]+/g,"_").replace(/^_+|_+$/g,"").slice(0,32);
  if(name.length<2) throw new Error("Use a filename with at least two letters or numbers.");
  return name;
}
export function validateEmojiAttachment(a: Pick<Attachment,"name"|"size"|"url">) {
  if(!/\.(png|jpe?g|gif|webp)$/i.test(a.name)) throw new Error("Only PNG, JPG, GIF and WebP images are supported.");
  if(a.size<1 || a.size>LIMIT) throw new Error("Image must be at most 256 KiB.");
  const url=new URL(a.url);
  if(url.protocol!=="https:" || !["cdn.discordapp.com","media.discordapp.net"].includes(url.hostname) || !url.pathname.startsWith("/attachments/")) throw new Error("Invalid Discord attachment URL.");
  return uploadEmojiName(a.name);
}
export async function handleEmojiUpload(i: ChatInputCommandInteraction, emojis: EmojiMap) {
  if(!emojiUploadAllowed(i) || !i.guild) { await i.reply({content:"Only the Executive Board can upload emojis.",flags:MessageFlags.Ephemeral}); return; }
  await i.deferReply({flags:MessageFlags.Ephemeral});
  const me=await i.guild.members.fetchMe();
  if(!me.permissions.has(PermissionFlagsBits.CreateGuildExpressions) && !me.permissions.has(PermissionFlagsBits.ManageGuildExpressions)) { await i.editReply("I need Create Expressions or Manage Expressions in this server."); return; }
  await i.guild.emojis.fetch();
  const results:string[]=[];
  const createdNames=new Set<string>();
  for(let n=1;n<=COUNT;n++) {
    const a=i.options.getAttachment(`file${n}`);
    if(!a) continue;
    try {
      const name=validateEmojiAttachment(a);
      if(createdNames.has(name)||i.guild.emojis.cache.some(e=>e.name===name)) { results.push(`Skipped **${name}** — already exists.`); continue; }
      const response=await fetch(a.url,{redirect:"error",signal:AbortSignal.timeout(10000)});
      if(!response.ok) throw new Error("Attachment could not be downloaded.");
      const data=Buffer.from(await response.arrayBuffer());
      if(!data.length||data.length>LIMIT) throw new Error("Image exceeds Discord's 256 KiB limit.");
      const emoji=await i.guild.emojis.create({name,attachment:data,reason:`Divine emoji upload by ${i.user.id}`});
      createdNames.add(name); rememberEmoji(emoji);
      Object.assign(emojis,{[name]:{id:emoji.id,name,animated:emoji.animated??false}});
      results.push(`Uploaded ${emoji.toString()} \`:${name}:\``);
    } catch(error) { results.push(`Failed file ${n}: ${error instanceof Error ? error.message.slice(0,140) : "Unknown error"}`); }
  }
  await i.editReply({content:results.join("\n").slice(0,1950)||"No files supplied.",allowedMentions:{parse:[]}});
}
