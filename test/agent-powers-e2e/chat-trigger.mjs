import assert from "node:assert/strict";
import { getMentionedAgentTask } from "../../src/lib/rara-agent-chat-trigger.js";

const sock = { user: { id: "12345:4@s.whatsapp.net", lid: "12345@lid" } };
const base = {
  isGroup: true,
  isCommand: false,
  fromMe: false,
  body: "tolong cari info @12345",
  mentionedJid: ["12345@s.whatsapp.net"],
};

assert.equal(getMentionedAgentTask(base, sock), "tolong cari info");
assert.equal(
  getMentionedAgentTask({ ...base, mentionedJid: [], quoted: { sender: "12345@s.whatsapp.net" } }, sock),
  "tolong cari info",
);
assert.equal(
  getMentionedAgentTask({ ...base, mentionedJid: [], quoted: { sender: "67890@s.whatsapp.net" } }, sock),
  null,
);
assert.equal(getMentionedAgentTask({ ...base, isGroup: false }, sock), null);
assert.equal(getMentionedAgentTask({ ...base, isCommand: true }, sock), null);
assert.equal(getMentionedAgentTask({ ...base, fromMe: true }, sock), null);
assert.equal(getMentionedAgentTask({ ...base, body: "@12345" }, sock), null);
assert.equal(
  getMentionedAgentTask({ ...base, mentionedJid: ["912345@s.whatsapp.net"] }, sock),
  null,
);

console.log("Agent chat trigger: 8/8 passed.");
