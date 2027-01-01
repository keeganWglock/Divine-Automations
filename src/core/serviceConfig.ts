import { config } from "./config.js";
// Order configuration is separate so existing server, package and credit settings stay intact.
export const serviceNames = ["Liveries", "Clothing", "Graphics", "Development"] as const;
export type ServiceName = (typeof serviceNames)[number];
export const statusNames = ["opened", "delayed", "closed", "reimagined"] as const;
export type ServiceStatus = (typeof statusNames)[number];
export const serviceConfig = {
  membershipRole: "1588381364321915042",
  categories: {
    Liveries: "1588387519760957491",
    Clothing: "1588389499031785524",
    Graphics: "1588389563766935564",
    Development: "1588389622931656704",
  },
  // Only the matching department is pinged or allowed to claim its orders.
  designerRole: "1588380864562204784",
  designerRoles: {
    Liveries: "1588381368688316457",
    Clothing: "1588381369422061781",
    Graphics: "1588384945640841298",
    Development: "1588384946819571742",
  } as Record<ServiceName, string>,
  employeeRoles: [] as string[],
  logChannel: "1588387142269411390", // Completed sale logs (separate from transcripts).
  transcriptChannel: "1588387287576744056",
  transcriptBanner: config.assets.transcriptBanner,
  // Shared ten-shirt pool; package and service checkouts coordinate durable reservations.
  paymentShirtUrls: config.packages.paymentShirtUrls,
  // Filenames without .png, left to right; edit to match your assets. Underscores and hyphens are also detected.
  statusEmojiParts: {
    opened: ["opened1", "opened2", "opened3"],
    delayed: ["delayed1", "delayed2", "delayed3"],
    closed: ["closed1", "closed2", "closed3"],
    reimagined: ["divine1", "divine2", "divine3"],
  } as Record<ServiceStatus, string[]>,
  servicesBanner: "assets/banners/DD_Services.webp",
  statusBanner: config.assets.statusBanner,
} as const;
