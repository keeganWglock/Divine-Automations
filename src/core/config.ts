/**
 * Purpose: Holds server IDs, channel IDs, roles, asset paths, package settings, and affiliate listings.
 * Edit: Update IDs and content here when the Discord server or branding changes.
 * Stability: High: incorrect IDs can break live routing and permissions.
 * Data: Static guild/channel/role IDs; no runtime writes.
 * Debug: Check the relevant Discord ID and bot permissions before changing routing.
 */
// Edit server IDs and asset paths here when moving the bot to another guild.
// Stability: high impact; every live panel and permission check uses these IDs.
const setting = (key: string) => process.env[key]?.trim() || "";
const robloxGroupId = setting("DIVINE_ROBLOX_GROUP_ID") || "766046325";
const paymentShirtIds = (
  setting("DIVINE_PAYMENT_SHIRTS") ||
  "111904184269048,80251391657256,111013421899423,104790777799466,102809475915962,102922720220073,138559674873274,71225730701239,126267302952947,73906263929905"
)
  .split(",")
  .map((id) => id.trim())
  .filter((id) => /^\d+$/.test(id));
const advertisementChannel = "1588385792143794176";
const paidChannelCategory =
  setting("DIVINE_PAID_CHANNEL_CATEGORY") || "1588397785064153168";
// The ad destination is a text channel, not a category. Fail closed on a conflicting ID.
const commerceEnabled =
  setting("DIVINE_ROBLOX_COMMERCE") === "true" &&
  /^\d+$/.test(robloxGroupId) &&
  paymentShirtIds.length > 0;
export const config = {
  commerceEnabled,
  bannersEnabled: setting("DIVINE_BANNERS_ENABLED") === "true",
  guildId: setting("DIVINE_GUILD_ID") || "1588347136129503264",
  brand: {
    name: "Divine",
    tagline: "Design & Creativity",
  },
  channels: {
    dashboard: "1588385473166835733",
    notices: setting("DIVINE_NOTICES_CHANNEL"),
    marketplace: "1588385491680764046",
    marketplaceLogs: "1588387249886593116",
    advertisements: advertisementChannel,
    paidChannelCategory:
      paidChannelCategory === advertisementChannel ? "" : paidChannelCategory,
    reviewDashboard: "1588385801472053434", // Existing feedback channel; change if separate.
    reviewLogs: "1588385801472053434",
    affiliates: "1588385510840336444",
    services: "1588385716008657007",
    courses: setting("DIVINE_COURSES_CHANNEL"),
    supporters: "1588385765266559036",
    purchaseLogs: "1588387215627518143",
    payoutLogs: "1588387311496732794",
    feedback: "1588385801472053434",
    portfolios: "1588385833394634872",
    chat: "1588386377110655076",
    suggestions: "1588386591716548748",
    employeeApplicationLogs: "1588387335450656991",
    designerApplicationLogs: "1588387358573858989",
    packerApplicationLogs: "1588387382623993886",
    packerApplication: "1588386144184434768",
    verification: "1588385216760643697",
  },
  roles: {
    employee: "1588380870195019847",
    creativeTeam: "1588380864562204784",
    packer: "1588380865774354472",
    customerSupport: setting("DIVINE_SUPPORT_ROLE") || "1588380574765154304",
    communityMember: "1588381366083649566",
    unverified: "1588381367937278042",
    executive: "1588380281088380935",
    coExecutive: "1588380347417104434",
    executivesBoard: "1588380377360236635",
    manager: "1588380570902335710",
    supervisor: "1588380571611168799",
  },
  links: {
    robloxGroup: `https://www.roblox.com/communities/${robloxGroupId}`,
  },
  assets: {
    marketplaceBanner: "assets/banners/DD_Marketplace.webp",
    reviewBanner: "assets/banners/DD_Information.webp",
    dashboardBanner: "assets/banners/DD_Dashboard.webp",
    verificationBanner: "assets/banners/DD_Verification.webp",
    affiliatesBanner: "assets/banners/DD_Affiliates.webp",
    portfolioBanner: "assets/banners/DD_Portfolio.webp",
    applicationBanner: "assets/banners/DD_Application.webp",
    packagesBanner: "assets/banners/DD_Packages.webp",
    statusBanner: "assets/banners/DD_Status.webp",
    transcriptBanner: "assets/banners/DD_Transcripts.webp",
    footerBanner: "assets/banners/DD_Footer.webp",
    emojis: "assets/emojis",
  },
  marketplace: {
    // Marketplace checkout uses the shared rotation pool.
    paymentsEnabled: commerceEnabled,
    membershipRole: "1588381364321915042",
    timezone: "America/New_York",
    intervalDays: 2,
    paidChannelDays: 30,
  },
  qualityControl: {
    forum: "1588487739228291163",
    role: "1588380861160755371",
    tags: {
      pending: "1588487881260015736",
      approved: "1588487926843445391",
      denied: "1588487962381779058",
    },
  },
  portfolios: {
    tags: {
      Liveries: setting("DIVINE_TAG_LIVERIES") || "1588489813575733268",
      Clothing: setting("DIVINE_TAG_CLOTHING") || "1588489849885687830",
      Graphics: setting("DIVINE_TAG_GRAPHICS") || "1588489903732301885",
      Development: setting("DIVINE_TAG_DEVELOPMENT") || "1588489940629725346",
    },
  },
  applications: {
    // Acceptance roles and field-specific roles are assigned only upon executive approval.
    employeeRoles: [
      "1588380862288760976",
      "1588380574765154304",
      "1588380869612273815",
      "1588381362988130334",
    ] as string[],
    designerRoles: [
      "1588380863719153737",
      "1588380864562204784",
      "1588380865023442964",
      "1588380869612273815",
      "1588380870195019847",
      "1588381362988130334",
    ] as string[],
    packerRoles: [
      "1588380865774354472",
      "1588380869612273815",
      "1588380870195019847",
      "1588381362988130334",
    ] as string[],
    // Dedicated packer team role, used to gate submission/configuration once set.
    packerAccessRole: "1588380865774354472" as string,
    // Optional additional packer roles per accepted field.
    packerFieldRoles: {
      Liveries: ["1588380866357366784"],
      Clothing: ["1588380866814414900"],
      Branding: ["1588380867514990632"],
      Development: ["1588380868895047730"],
    } as Record<string, string[]>,
    designerFieldRoles: {
      Liveries: ["1588381368688316457"],
      Clothing: ["1588381369422061781"],
      Graphics: ["1588384945640841298"],
      Development: ["1588384946819571742"],
    } as Record<string, string[]>,
    reviewerRoles: ["1588380377360236635"] as string[],
    retryHours: 24,
  },
  commands: {
    fundsRole: "1588380377360236635",
    creditAddRole: "1588380570902335710",
    creditRemoveRole: "1588380570902335710",
    creditHistoryRole: "1588380570902335710",
    creditViewOthersRole: "1588380570902335710",
    creditLogChannel: "1588387268433805322",
  },
  packages: {
    requestPanelChannel: "1588386765167792333",
    reviewChannel: "1588386837846827039",
    listingChannels: {
      Liveries: "1588386175813558312",
      Clothing: "1588386194478075995",
      Development: "1588386300216746177",
      Branding: "1588386277269704734",
    },
    customizationTicketCategory:
      setting("DIVINE_CUSTOMIZATION_CATEGORY") || "1588386722905854156",
    logChannel: "1588387142269411390",
    robloxGroupId,
    // Only this Discord account can replace the Roblox cookie through the bot's DM.
    robloxCookieOwnerDiscordId: setting("DIVINE_COOKIE_OWNER_ID"),
    // Asset CreatorTargetId points to this group; Creator.Id is a separate record ID.
    paymentGroupId: robloxGroupId,
    // Only these group-owned classic shirts may be repriced for package checkout.
    paymentShirtUrls: paymentShirtIds.map(
      (id) => `https://www.roblox.com/catalog/${id}`,
    ),
  },
} as const;

export type AffiliateListing = {
  name: string;
  description: string;
  inviteUrl: string;
  iconFile?: string;
  iconUrl?: string;
};

// Edit this list to add, remove, or change affiliate cards.
export const affiliateListings: AffiliateListing[] = [];
