/** Optional local artwork. No banner attachments or components until enabled and present. */
import { existsSync } from "node:fs";
import { AttachmentBuilder, ContainerBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, SeparatorBuilder, SeparatorSpacingSize } from "discord.js";
import { projectPath } from "./state.js";
import { config } from "./config.js";
import path from "node:path";
export function hasArtwork(file: string) { return config.bannersEnabled && existsSync(projectPath(file)); }
export function artwork(file: string): MediaGalleryBuilder[] { return hasArtwork(file) ? [new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(`attachment://${path.basename(file)}`))] : []; }
export function artworkFiles(file: string): AttachmentBuilder[] { return hasArtwork(file) ? [new AttachmentBuilder(projectPath(file), { name: path.basename(file) })] : []; }
export function artworkSeparator(file: string, separator: SeparatorBuilder): SeparatorBuilder[] { return hasArtwork(file) ? [separator] : []; }
export function appendFooter(container: ContainerBuilder) {
  if (!hasArtwork(config.assets.footerBanner)) return container;
  return container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Large)).addMediaGalleryComponents(...artwork(config.assets.footerBanner));
}
export const footerFiles = () => artworkFiles(config.assets.footerBanner);
