import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ChannelType,
  ComponentType,
  ButtonStyle,
  type Interaction,
  type Message,
} from "discord.js";
import { config } from "../src/core/config.js";
import { serviceConfig } from "../src/core/serviceConfig.js";
import {
  saveOrders,
  loadOrders,
  type ServiceOrder,
} from "../src/commerce/orderStore.js";
import {
  canReview,
  canSubmit,
  qualityModal,
  orderPrice,
  parsePrice,
  imageFiles,
  qualityCommands,
  handleQualityInteraction,
  handleQualityPrefix,
  qualityPayload,
  type QualityRecord,
} from "../src/features/qualityControl.js";
import { projectPath } from "../src/core/state.js";
import { readFile } from "node:fs/promises";
const order: ServiceOrder = {
  id: "1234567",
  service: "Liveries",
  owner: "100000000000000010",
  ownerName: "Customer",
  channelId: "100000000000000011",
  designer: "100000000000000012",
  designerName: "Designer",
  createdAt: 1,
  confirmed: true,
  referenceReceived: true,
  status: "claimed",
  products: "Police livery",
  quantity: 1,
  budget: 900,
  description: "Test",
  payments: [],
};
const qa = "100000000000000013";
const qc = config.qualityControl;
const upload = {
  name: "test.png",
  url: "https://cdn.discordapp.com/attachments/1/2/test.png",
  size: 1024,
  contentType: "image/png",
};
test("quality control command and modal use five fields and prefilled order values, without treating budget as price", () => {
  assert.equal(qualityCommands[0]!.name, "quality");
  assert.equal(qualityCommands[0]!.options![0]!.name, "control");
  const json = qualityModal(order).toJSON();
  assert.equal(json.components.length, 5);
  const [ch, customer, price, product, images] = json.components;
  assert.equal(ch?.type, ComponentType.Label);
  assert.deepEqual((ch as any).component.default_values, [
    { id: order.channelId, type: "channel" },
  ]);
  assert.deepEqual((customer as any).component.default_values, [
    { id: order.owner, type: "user" },
  ]);
  assert.equal((price as any).component.value, undefined);
  assert.equal((product as any).component.value, order.products);
  assert.equal((images as any).component.type, ComponentType.FileUpload);
  const paidOrder: ServiceOrder = {
    ...order,
    paidPaymentId: "p",
    payments: [
      {
        id: "p",
        assetId: "1",
        url: "https://www.roblox.com/catalog/1",
        robloxId: "1",
        price: 250,
        charged: 358,
        createdAt: "2026-01-01",
        expiresAt: "2026-01-01",
        state: "paid",
      },
    ],
  };
  assert.equal(orderPrice(paidOrder), 250);
  assert.equal(
    (qualityModal(paidOrder).toJSON().components[2] as any).component.value,
    "250",
  );
  assert.equal(orderPrice(order), undefined);
});
test("quality permissions and upload validation prevent impersonation, self-review, and unsafe uploads", () => {
  assert.equal(canSubmit(order, order.owner, []), false);
  assert.equal(canSubmit(order, order.designer!, []), true);
  assert.equal(
    canSubmit({ ...order, status: "closed" }, order.designer!, []),
    false,
  );
  const record = { designer: order.designer!, submitter: order.designer! };
  assert.equal(canReview(config.guildId, [qc.role], qa, record), true);
  assert.equal(
    canReview(config.guildId, [qc.role], record.designer, record),
    false,
  );
  assert.equal(
    canReview(config.guildId, [config.roles.manager], qa, record),
    false,
  );
  assert.equal(canReview("other", [qc.role], qa, record), false);
  assert.equal(parsePrice("250"), 250);
  assert.throws(() => parsePrice("-1"));
  assert.throws(() => parsePrice("1.5"));
  assert.equal(imageFiles([upload])[0]?.name, "qc-image-1.png");
  assert.equal(
    imageFiles([
      {
        ...upload,
        name: "Test.PNG",
        url: "https://cdn.discordapp.com/ephemeral-attachments/123/456/Test.PNG?ex=123&is=456&hm=abc",
      },
    ])[0]?.name,
    "qc-image-1.png",
  );
  assert.equal(
    imageFiles([
      {
        ...upload,
        contentType: null,
        url: "https://media.discordapp.net/ephemeral-attachments/123/456/test.png",
      },
    ])[0]?.name,
    "qc-image-1.png",
  );
  assert.throws(() => imageFiles([{ ...upload, contentType: "text/plain" }]));
  assert.throws(() => imageFiles([{ ...upload, name: "test.exe" }]));
  assert.throws(() =>
    imageFiles([
      {
        ...upload,
        url: "https://cdn.discordapp.com:444/ephemeral-attachments/123/456/test.png",
      },
    ]),
  );
  assert.throws(() =>
    imageFiles([
      { ...upload, url: "https://example.com/attachments/1/2/test.png" },
    ]),
  );
  assert.throws(() => imageFiles([{ ...upload, size: 9 * 1024 * 1024 }]));
});
test("quality post uses only QA role mentions, grey buttons, images, and no action buttons after review", () => {
  const record: QualityRecord = {
    id: "1",
    orderId: order.id,
    channelId: order.channelId!,
    customer: order.owner,
    designer: order.designer!,
    submitter: order.designer!,
    price: 250,
    product: "@everyone livery",
    images: ["qc-image-1.png"],
    status: "pending",
  };
  const p = qualityPayload(record, true);
  assert.deepEqual(p.allowedMentions, { parse: [], roles: [qc.role] });
  const json = p.components[0]!.toJSON();
  const row = json.components.find((c) => c.type === ComponentType.ActionRow);
  assert.ok(row && row.type === ComponentType.ActionRow);
  assert.equal((row.components[0] as any).style, ButtonStyle.Secondary);
  assert.equal((row.components[1] as any).style, ButtonStyle.Secondary);
  assert.match(JSON.stringify(json), /attachment:\/\/qc-image-1.png/);
  const approved = qualityPayload({
    ...record,
    status: "approved",
    reviewer: qa,
  });
  assert.equal(
    approved.components[0]!.toJSON().components.some(
      (c) => c.type === ComponentType.ActionRow,
    ),
    false,
  );
  assert.deepEqual(approved.allowedMentions, { parse: [] });
});
test("submission, approval and denial persist, apply tags, notify correct recipients and never change order ledger", async () => {
  await saveOrders({
    orders: { [order.id]: order },
    statuses: {
      Liveries: "opened",
      Clothing: "opened",
      Graphics: "opened",
      Development: "opened",
    },
  });
  const original = await loadOrders();
  let posts = 0;
  const notices: any[] = [];
  const dms: any[] = [];
  const replies: string[] = [];
  const tags: string[][] = [];
  let thread: any;
  const forum = {
    type: ChannelType.GuildForum,
    guildId: config.guildId,
    availableTags: Object.values(qc.tags).map((id) => ({ id })),
    threads: {
      create: async (p: any) => {
        posts++;
        assert.deepEqual(p.appliedTags, [qc.tags.pending]);
        assert.equal(p.message.files.length, 1);
        thread = {
          id: `10000000000000002${posts}`,
          guildId: config.guildId,
          parentId: qc.forum,
          appliedTags: [qc.tags.pending],
          isThread: () => true,
          setAppliedTags: async (v: string[]) => {
            tags.push(v);
            thread.appliedTags = v;
          },
          fetchStarterMessage: async () => ({ edit: async () => {} }),
        };
        return thread;
      },
    },
  };
  const channel = {
    type: ChannelType.GuildText,
    guildId: config.guildId,
    parentId: serviceConfig.categories.Liveries,
    send: async (p: any) => {
      notices.push(p);
    },
  };
  const client = {
    channels: {
      fetch: async (id: string) => (id === qc.forum ? forum : channel),
    },
    users: {
      fetch: async (id: string) => {
        assert.equal(id, order.designer);
        return {
          send: async (p: any) => {
            dms.push(p);
          },
        };
      },
    },
  };
  function mock(
    customId: string,
    id: string,
    actor: string,
    roles: string[],
    modal: boolean,
    chan: any,
  ) {
    const i: any = {
      id,
      customId,
      guildId: config.guildId,
      channel: chan,
      channelId: chan?.id ?? order.channelId,
      member: { roles },
      user: { id: actor },
      client,
      deferred: false,
      isChatInputCommand: () => false,
      isButton: () => !modal,
      isModalSubmit: () => modal,
      deferReply: async () => {
        i.deferred = true;
      },
      editReply: async (p: any) => {
        replies.push(p.content);
      },
      reply: async (p: any) => {
        replies.push(p.content);
      },
      fields: {
        getSelectedChannels: () => ({ first: () => ({ id: order.channelId }) }),
        getSelectedUsers: () => ({ first: () => ({ id: order.owner }) }),
        getTextInputValue: (key: string) =>
          key === "price"
            ? "250"
            : key === "reason"
              ? "Fix alignment"
              : "Police livery",
        getUploadedFiles: () =>
          new Map([
            [
              "1",
              {
                ...upload,
                name: "test.PNG",
                url: "https://cdn.discordapp.com/ephemeral-attachments/123/456/test.PNG?ex=123&is=456&hm=abc",
                contentType: null,
              },
            ],
          ]),
      },
    };
    return i as Interaction;
  }
  const submit = (id: string) =>
    handleQualityInteraction(
      mock(
        `qc:form:${order.channelId}`,
        id,
        order.designer!,
        [],
        true,
        channel,
      ),
    );
  await submit("100000000000000031");
  await submit("100000000000000032");
  assert.equal(posts, 1);
  await handleQualityInteraction(
    mock(
      "qc:approve:100000000000000031",
      "100000000000000033",
      qa,
      [qc.role],
      false,
      thread,
    ),
  );
  assert.deepEqual(tags[0], [qc.tags.approved]);
  assert.equal(notices.length, 1);
  assert.match(notices[0].content, /Approved/);
  await handleQualityInteraction(
    mock(
      "qc:approve:100000000000000031",
      "100000000000000034",
      qa,
      [qc.role],
      false,
      thread,
    ),
  );
  assert.equal(notices.length, 1);
  await submit("100000000000000035");
  await handleQualityInteraction(
    mock(
      "qc:denial:100000000000000035",
      "100000000000000036",
      qa,
      [qc.role],
      true,
      thread,
    ),
  );
  assert.deepEqual(tags[1], [qc.tags.denied]);
  assert.equal(dms.length, 1);
  assert.match(dms[0].content, /Fix alignment/);
  assert.match(dms[0].content, /https:\/\/discord.com\/channels\//);
  const ledger = JSON.parse(
    await readFile(projectPath("data", "qualityControl.json"), "utf8"),
  );
  assert.equal(ledger["100000000000000031"].status, "approved");
  assert.equal(ledger["100000000000000035"].status, "denied");
  assert.deepEqual(await loadOrders(), original);
  assert.ok(replies.length);
});

test("prefix QC deletes the command, sends only a temporary button and deletes it after opening the modal", async () => {
  await saveOrders({
    orders: { [order.id]: order },
    statuses: {
      Liveries: "opened",
      Clothing: "opened",
      Graphics: "opened",
      Development: "opened",
    },
  });
  let commandDeletes = 0;
  let promptDeletes = 0;
  let modalOpened = false;
  let payload: any;
  const prompt = {
    id: "100000000000000042",
    delete: async () => {
      promptDeletes++;
    },
  };
  const message = {
    content: "-qc",
    guildId: config.guildId,
    channelId: order.channelId,
    author: { id: order.designer },
    member: null,
    delete: async () => {
      commandDeletes++;
    },
    channel: {
      isSendable: () => true,
      send: async (p: any) => {
        payload = p;
        return prompt;
      },
    },
  } as unknown as Message;
  assert.equal(await handleQualityPrefix(message), true);
  assert.equal(commandDeletes, 1);
  assert.equal(payload.content, undefined);
  const button = payload.components[0].toJSON().components[0];
  assert.equal(button.label, "Quality Control");
  const interaction = {
    customId: button.custom_id,
    guildId: config.guildId,
    channelId: order.channelId,
    user: { id: order.designer },
    member: { roles: [] },
    message: prompt,
    isChatInputCommand: () => false,
    isButton: () => true,
    isModalSubmit: () => false,
    showModal: async () => {
      modalOpened = true;
    },
  } as unknown as Interaction;
  await handleQualityInteraction(interaction);
  assert.equal(modalOpened, true);
  assert.equal(promptDeletes, 1);
});
