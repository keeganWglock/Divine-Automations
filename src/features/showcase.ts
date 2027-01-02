/** Render three classic Roblox clothing sets using the original showcase layout. */
import sharp from "sharp";
import {
  AttachmentBuilder,
  MessageFlags,
  SlashCommandBuilder,
  type Attachment,
  type ChatInputCommandInteraction,
} from "discord.js";
import { projectPath } from "../core/state.js";

const BACKGROUND_PATH = projectPath("assets", "showcase", "showcase.png");
type CropConfig = {
  name: string;
  cutLeft: number;
  cutTop: number;
  pasteLeft: number;
  pasteTop: number;
  width: number;
  height: number;
};
type ThreeTemplates = readonly [Buffer, Buffer, Buffer];

const SHIRT_1_CONFIGS = [
  {
    name: "torsoFront1",
    cutLeft: 231,
    cutTop: 74,
    pasteLeft: 80,
    pasteTop: 58,
    width: 128,
    height: 128,
  },
  {
    name: "torsoBack1",
    cutLeft: 427,
    cutTop: 74,
    pasteLeft: 80,
    pasteTop: 328,
    width: 128,
    height: 128,
  },
  {
    name: "rightFront1",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 16,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront1",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 208,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack1",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 208,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack1",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 16,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide1",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 6,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

const SHIRT_2_CONFIGS = [
  {
    name: "torsoFront2",
    cutLeft: 231,
    cutTop: 74,
    pasteLeft: 362,
    pasteTop: 58,
    width: 128,
    height: 128,
  },
  {
    name: "torsoBack2",
    cutLeft: 427,
    cutTop: 74,
    pasteLeft: 362,
    pasteTop: 328,
    width: 128,
    height: 128,
  },
  {
    name: "rightFront2",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 298,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront2",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 490,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack2",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 490,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack2",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 298,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide2",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 288,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

const SHIRT_3_CONFIGS = [
  {
    name: "torsoFront3",
    cutLeft: 231,
    cutTop: 74,
    pasteLeft: 644,
    pasteTop: 58,
    width: 128,
    height: 128,
  },
  {
    name: "torsoBack3",
    cutLeft: 427,
    cutTop: 74,
    pasteLeft: 644,
    pasteTop: 328,
    width: 128,
    height: 128,
  },
  {
    name: "rightFront3",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 580,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront3",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 772,
    pasteTop: 58,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack3",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 772,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack3",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 580,
    pasteTop: 328,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide3",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 570,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

const PANTS_1_CONFIGS = [
  {
    name: "rightFront1",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 80,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront1",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 144,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack1",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 144,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack1",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 80,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide1",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 218,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

const PANTS_2_CONFIGS = [
  {
    name: "rightFront2",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 362,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront2",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 426,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack2",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 426,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack2",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 362,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide2",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 500,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

const PANTS_3_CONFIGS = [
  {
    name: "rightFront3",
    cutLeft: 217,
    cutTop: 355,
    pasteLeft: 644,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "leftFront3",
    cutLeft: 308,
    cutTop: 355,
    pasteLeft: 708,
    pasteTop: 186,
    width: 64,
    height: 128,
  },
  {
    name: "rightBack3",
    cutLeft: 85,
    cutTop: 355,
    pasteLeft: 708,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "leftBack3",
    cutLeft: 440,
    cutTop: 355,
    pasteLeft: 644,
    pasteTop: 456,
    width: 64,
    height: 128,
  },
  {
    name: "rightSide3",
    cutLeft: 151,
    cutTop: 355,
    pasteLeft: 782,
    pasteTop: 192,
    width: 64,
    height: 128,
  },
];

export const showcaseCommands = [
  new SlashCommandBuilder()
    .setName("showcase")
    .setDescription("Showcase three Roblox clothing sets.")
    .addAttachmentOption((option) =>
      option
        .setName("shirt1")
        .setDescription("Upload first shirt template.")
        .setRequired(true),
    )
    .addAttachmentOption((option) =>
      option
        .setName("shirt2")
        .setDescription("Upload second shirt template.")
        .setRequired(true),
    )
    .addAttachmentOption((option) =>
      option
        .setName("shirt3")
        .setDescription("Upload third shirt template.")
        .setRequired(true),
    )
    .addAttachmentOption((option) =>
      option
        .setName("pants1")
        .setDescription("Upload first pants template.")
        .setRequired(true),
    )
    .addAttachmentOption((option) =>
      option
        .setName("pants2")
        .setDescription("Upload second pants template (optional)."),
    )
    .addAttachmentOption((option) =>
      option
        .setName("pants3")
        .setDescription("Upload third pants template (optional)."),
    )
    .toJSON(),
];

async function fetchTemplate(attachment: Attachment): Promise<Buffer> {
  const response = await fetch(attachment.url, {
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok)
    throw new Error(
      `Could not download ${attachment.name} (HTTP ${response.status}).`,
    );
  const input = Buffer.from(await response.arrayBuffer());
  const image = sharp(input, { limitInputPixels: 16_000_000 });
  const { width, height } = await image.metadata();
  if (!width || !height || width < 555 || height < 483) {
    throw new Error(
      `${attachment.name} is too small for the classic Roblox clothing template. Use a 585 × 559 template.`,
    );
  }
  return image.png().toBuffer();
}

async function extractComposites(
  sourceBuffer: Buffer,
  configs: readonly CropConfig[],
) {
  return Promise.all(
    configs.map(async (config) => ({
      input: await sharp(sourceBuffer)
        .extract({
          left: config.cutLeft,
          top: config.cutTop,
          width: config.width,
          height: config.height,
        })
        .png()
        .toBuffer(),
      left: config.pasteLeft,
      top: config.pasteTop,
    })),
  );
}

/** Pants first, shirts last: preserve the original compositing order. */
export async function renderShowcase(
  shirts: ThreeTemplates,
  pants: ThreeTemplates,
): Promise<Buffer> {
  const [s1, s2, s3, p1, p2, p3] = await Promise.all([
    extractComposites(shirts[0], SHIRT_1_CONFIGS),
    extractComposites(shirts[1], SHIRT_2_CONFIGS),
    extractComposites(shirts[2], SHIRT_3_CONFIGS),
    extractComposites(pants[0], PANTS_1_CONFIGS),
    extractComposites(pants[1], PANTS_2_CONFIGS),
    extractComposites(pants[2], PANTS_3_CONFIGS),
  ]);
  const background = sharp(BACKGROUND_PATH);
  const { width, height } = await background.metadata();
  if (width !== 852 || height !== 600)
    throw new Error("Showcase background must be exactly 852 × 600 pixels.");
  return background
    .composite([...p1, ...p2, ...p3, ...s1, ...s2, ...s3])
    .png()
    .toBuffer();
}

export async function handleShowcaseCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const pants2 = interaction.options.getAttachment("pants2");
  const pants3 = interaction.options.getAttachment("pants3");
  if (Boolean(pants2) !== Boolean(pants3)) {
    await interaction.reply({
      content:
        "Upload either one pants template for all three sets, or three separate pants templates. Two templates are not supported.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply();
  try {
    const [shirt1, shirt2, shirt3, pants1] = await Promise.all([
      fetchTemplate(interaction.options.getAttachment("shirt1", true)),
      fetchTemplate(interaction.options.getAttachment("shirt2", true)),
      fetchTemplate(interaction.options.getAttachment("shirt3", true)),
      fetchTemplate(interaction.options.getAttachment("pants1", true)),
    ]);
    const [secondPants, thirdPants] =
      pants2 && pants3
        ? await Promise.all([fetchTemplate(pants2), fetchTemplate(pants3)])
        : [pants1, pants1];
    const result = await renderShowcase(
      [shirt1, shirt2, shirt3],
      [pants1, secondPants, thirdPants],
    );
    await interaction.editReply({
      files: [new AttachmentBuilder(result, { name: "showcase.png" })],
    });
  } catch (error) {
    console.error("Error generating showcase:", error);
    await interaction.editReply({
      content:
        "Unable to generate the showcase. Check that your uploads are valid classic Roblox clothing templates and try again.",
      allowedMentions: { parse: [] },
    });
  }
}
