# Divine Automations

Separate copy of the Reimagined v20 marketplace/reviews project with new Divine channel and role IDs, the previous feature set, banner-free layouts, and a bulk server emoji uploader. This is a new bot installation, not a data migration. No old credentials, panel IDs, customer records, payout balances, saved payment reservations, package files, or dependency folders are distributed.

## Initial setup

Use Node 22+ (the locked Discord.js/TypeScript toolchain is tested with Node 22). Run `npm ci --include=dev --include=optional`, then `npm run check && npm test`. Copy `.env.example` to `.env`, set `DISCORD_TOKEN` to the Divine bot token and `DIVINE_GUILD_ID` to the new server's ID. Configure Dock for the new guild, and Cookie API for transcripts. Do not commit `.env` or `data/`. Give the bot appropriate role hierarchy and channel permissions (including Manage Roles/Channels, Create Expressions, Manage Messages/Threads, and Attach Files) and enable Guild Members and Message Content privileged intents. Run `npm run diagnose`, then `npm start` or the PM2 setup below.

### IDs to confirm

The supplied roles and channels are in `src/core/config.ts` and the service/support settings. Employee acceptance roles are used exactly as provided; no extra generic Employee role was inserted. The confirmed Customer Relations role is `1588380574765154304`; `DIVINE_SUPPORT_ROLE` can override it. Review panel and review submissions use the single provided Reviews channel. The Community channel is the ad posting destination. Existing affiliate listings were cleared for the new server.

Guild `1588347136129503264` and customization category `1588386722905854156` are configured. Paid-channel category `1588397785064153168` is configured. The four portfolio tag IDs remain to be supplied. Set the respective tag variables in `.env`. The Community advertisement channel remains a separate text channel. Portfolios with missing tags are created without those tags, and with a text starter when no banner exists. Missing paid-channel category blocks paid-channel checkout. Missing customization category must be configured before offering customizable packages. Optional old notices/courses destinations are left unset. Reviewers remain Executive Board only.

### Payment safety

Package/order/marketplace functionality is retained. Roblox commerce and the group-sales monitor are deliberately off until you set `DIVINE_ROBLOX_GROUP_ID`, `DIVINE_PAYMENT_SHIRTS`, `ROBLOX_COOKIE`, `DIVINE_COOKIE_OWNER_ID` and `DIVINE_ROBLOX_COMMERCE=true`. Use shirts owned by the confirmed payment group. If keeping the previous group and ten rotation shirts, first stop the old bot's payment processing and reconcile any old active or retired reservations. Two independent processes must never reprice the same rotation shirts. The confirmed original group and ten rotation IDs are now defaults. Commerce still requires explicit activation after the old bot stops using them.

### Artwork and emojis

`assets/banners/` is intentionally empty. The app checks `DIVINE_BANNERS_ENABLED` and file existence, so missing banners neither attach files nor create empty media galleries. When the new art is ready, use `.webp` filenames listed in `src/core/config.ts`, `src/core/serviceConfig.ts`, and `src/embeds/support.ts`: `DD_Dashboard.webp`, `DD_Verification.webp`, `DD_Affiliates.webp`, `DD_Application.webp`, `DD_Packages.webp`, `DD_Services.webp`, `DD_Status.webp`, `DD_Transcripts.webp`, `DD_Portfolio.webp`, `DD_Marketplace.webp`, `DD_Information.webp`, `DD_Assistance.webp`, `DD_Footer.webp`. Set `DIVINE_BANNERS_ENABLED=true` and restart. The earlier footer exclusions remain in effect. Existing emoji assets are preserved. Startup sync resolves names from the new guild instead of using old server emoji IDs; application emojis or Unicode are fallbacks where needed. Old Reimagined status artwork is retained on disk, but the membership status uses Divine text until `divine1`, `divine2`, and `divine3` status pieces are available. Upload `divine.png` and `star.png` as desired.

Use `/emoji upload file1:<image> file2:<image> ... file10:<image>` (Executive Board only). The filenames become sanitized emoji names, existing names are skipped, and the bot reports each result privately. The server persists uploaded emojis, so uploads do not depend on Git. Discord requires Create Expressions or Manage Expressions and has a 256 KiB per-emoji limit and server capacity limits.

## VPS / PM2

Create a new GitHub repository for Divine and upload this project without credentials or runtime data. On your VPS, clone the new repository, configure `.env`, and run:

```bash
cd /root/Divine-Automations
npm ci --include=dev --include=optional --no-audit --no-fund
npm run check && npm test
npm run diagnose
pm2 start npm --name Divine-Live -- start
pm2 save
pm2 logs Divine-Live --lines 30
```

Automatic deployment is not bundled in this project. If desired, configure a separate VPS-only deployment script outside the Git checkout. Never restart Reimagined-Live as part of Divine deployment.

Do not copy the old bot's runtime folder or reuse its token while both bots are live. Back up Divine's own `data/` and `.env` securely. A new installation can use local ignored `data/`; the optional `DIVINE_DATA_DIR` setting is for a separately prepared existing ledger and fails closed if its package ledger is missing. New package files and payment records must not be committed to GitHub.

The original Order Agreement/Pricing content was not supplied; the existing placeholder behavior remains. Live Discord, Dock, Cookie API, Roblox, and VPS deployment still need configuration and testing. The automated tests use fixtures and mocked services, not the new guild or real Robux.
