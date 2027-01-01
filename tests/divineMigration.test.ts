import assert from 'node:assert/strict';
import { test } from 'node:test';
import { config } from '../src/core/config.js';
import { buildDashboardPayload } from '../src/features/dashboard.js';
import { buildVerificationPayload } from '../src/features/verification.js';
import { buildAffiliatesPayload } from '../src/features/affiliates.js';
import { marketplacePanel } from '../src/features/marketplace.js';
import { reviewPanel } from '../src/features/reviews.js';
import { careersPayload, packerPanelPayload } from '../src/features/applications.js';
import { servicesPayload } from '../src/embeds/services.js';
import { emojiCommands, emojiUploadAllowed, uploadEmojiName, validateEmojiAttachment } from '../src/features/emojiUpload.js';
import { namedEmojiText, rememberEmoji } from '../src/core/emojis.js';
test('Divine panels are valid without banner files and use the new server IDs',()=>{
  const panels=[buildDashboardPayload({}),buildVerificationPayload({}),buildAffiliatesPayload({}),marketplacePanel(),reviewPanel(),careersPayload(),packerPanelPayload(),servicesPayload()];
  for(const p of panels){ assert.deepEqual(p.files,[]); assert.doesNotMatch(JSON.stringify(p.components.map(c=>c.toJSON())),/attachment:\/\/DD_/); }
  assert.equal(config.channels.dashboard,'1588385473166835733');
  assert.equal(config.roles.executivesBoard,'1588380377360236635');
  assert.equal(config.applications.employeeRoles.length,4);
  assert.equal(config.applications.designerRoles.length,6);
  assert.equal(config.applications.packerRoles.length,4);
});
test('emoji upload command accepts up to ten attachments and requires the executive board in this guild',()=>{
  const options=emojiCommands[0]!.options![0]!; assert.equal(options.name,'upload');
  assert.equal(emojiUploadAllowed({guildId:config.guildId,member:{roles:[config.roles.executivesBoard]}} as never),true);
  assert.equal(emojiUploadAllowed({guildId:config.guildId,member:{roles:[config.roles.manager]}} as never),false);
  assert.equal(emojiUploadAllowed({guildId:'other',member:{roles:[config.roles.executivesBoard]}} as never),false);
  assert.equal(uploadEmojiName('My Star!.png'),'my_star');
  assert.equal(validateEmojiAttachment({name:'star.png',size:100,url:'https://cdn.discordapp.com/attachments/1/2/star.png'}),'star');
  assert.throws(()=>validateEmojiAttachment({name:'star.png',size:300000,url:'https://cdn.discordapp.com/attachments/1/2/star.png'}));
  assert.throws(()=>validateEmojiAttachment({name:'star.png',size:100,url:'https://example.com/attachments/1/2/star.png'}));
  rememberEmoji({id:'100000000000000010',name:'star'}); assert.equal(namedEmojiText('star','⭐'),'<:star:100000000000000010>');
});
