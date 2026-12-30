import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
process.chdir(root);
const dbDir = `/tmp/rara-timecapsule-${Date.now()}`;
fs.mkdirSync(dbDir, { recursive: true });

const { initDatabase, getDatabase } = await import(`${root}/src/lib/rara-database.js`);
await initDatabase(`${dbDir}/db.json`);
const { handler } = await import(`${root}/plugins/fun/timecapsule.js`);
const {
  armReminder,
  restoreReminders,
} = await import(`${root}/src/lib/rara-reminder-engine.js`);

const sender = "62812@s.whatsapp.net";
const group = "test-group@g.us";
let replies = [];
let sends = [];
const sock = {
  sendMessage: async (jid, content) => {
    sends.push({ jid, ...content });
    return { key: { id: `test-${sends.length}` } };
  },
};

function message(text, user = sender) {
  return {
    text,
    sender: user,
    pushName: "Tester",
    chat: group,
    key: { remoteJid: group },
    react: async () => {},
    reply: async (reply) => replies.push(String(reply)),
  };
}

const run = async (text, user) => handler(message(text, user), {
  sock,
  config: { command: { prefix: "." } },
});

global.raraReminders = [];
await run("7|Pesan rahasia untuk masa depan");
let capsule = global.raraReminders.find((item) => item.kind === "timecapsule");
assert.ok(capsule, "creation adds an active capsule");
assert.ok(capsule.fireAt > Date.now(), "capsule gets a future opening time");
assert.equal(capsule.jid, group, "capsule targets the originating group");
assert.equal((getDatabase().setting("raraReminders") || []).length, 1, "capsule persists");
assert.ok(!replies.at(-1).includes(capsule.message), "creation response hides the message");
assert.ok(capsule.timerId, "capsule is armed");

await run("list");
assert.ok(replies.at(-1).includes(capsule.id), "list shows capsule ID");
assert.ok(!replies.at(-1).includes(capsule.message), "list never reveals capsule content");

await run(`del ${capsule.id}`, "62813@s.whatsapp.net");
assert.equal(capsule.fired, false, "another sender cannot cancel the capsule");
await run(`del ${capsule.id}`);
assert.equal(capsule.fired, true, "owner can cancel the capsule");
assert.equal(capsule.cancelled, true);
assert.equal((getDatabase().setting("raraReminders") || []).length, 0, "cancel removes it from persistence");

await run(`366|Too far`);
assert.equal(global.raraReminders.filter((item) => item.kind === "timecapsule" && !item.fired).length, 0, "rejects durations above one year");
await run(`1|${"x".repeat(501)}`);
assert.equal(global.raraReminders.filter((item) => item.kind === "timecapsule" && !item.fired).length, 0, "rejects oversized content");

for (let i = 0; i < 5; i++) await run(`7|Capsule ${i + 1}`);
assert.equal(global.raraReminders.filter((item) => item.kind === "timecapsule" && !item.fired).length, 5, "allows up to five active capsules");
await run("7|Capsule six");
assert.equal(global.raraReminders.filter((item) => item.kind === "timecapsule" && !item.fired).length, 5, "rejects a sixth active capsule");
for (const item of [...global.raraReminders].filter((reminder) => reminder.kind === "timecapsule" && !reminder.fired)) {
  await run(`del ${item.id}`);
}

const expired = {
  id: "TC-EXPIRE",
  kind: "timecapsule",
  jid: group,
  sender,
  senderName: "Tester",
  message: "Opened automatically",
  fireAt: Date.now() + 25,
  createdAt: Date.now(),
  fired: false,
};
global.raraReminders.push(expired);
armReminder(sock, expired);
await new Promise((resolve) => setTimeout(resolve, 100));
assert.equal(expired.fired, true, "timer opens a capsule automatically");
assert.ok(sends.some((item) => item.jid === group && item.text.includes("Opened automatically")), "opened message is sent to target chat");

const overdue = {
  id: "TC-OVERDUE",
  kind: "timecapsule",
  jid: group,
  sender,
  message: "Opened after restart",
  fireAt: Date.now() - 1000,
  createdAt: Date.now() - 86_400_000,
  fired: false,
};
getDatabase().setting("raraReminders", [overdue]);
global.raraReminders = [];
const restored = restoreReminders(sock);
assert.equal(restored.missed, 1, "overdue capsule is recognized on restore");
await new Promise((resolve) => setTimeout(resolve, 100));
assert.ok(sends.some((item) => item.text.includes("Opened after restart") && item.text.includes("Terlewat")), "overdue capsule opens after restart");

const oldSocketSends = [];
const newSocketSends = [];
const pending = {
  id: "TC-REBIND",
  kind: "timecapsule",
  jid: group,
  sender,
  message: "Opened through the reconnected socket",
  fireAt: Date.now() + 120,
  createdAt: Date.now(),
  fired: false,
};
global.raraReminders = [pending];
getDatabase().setting("raraReminders", [pending]);
armReminder({ sendMessage: async (jid, content) => oldSocketSends.push({ jid, ...content }) }, pending);
const rebound = restoreReminders({
  sendMessage: async (jid, content) => newSocketSends.push({ jid, ...content }),
});
assert.equal(rebound.rearmed, 1, "active reminder is rearmed after reconnect");
await new Promise((resolve) => setTimeout(resolve, 180));
assert.equal(oldSocketSends.length, 0, "pre-reconnect socket is no longer used");
assert.ok(newSocketSends.some((item) => item.text.includes("Opened through the reconnected socket")), "reminder sends through the current socket");

for (const item of global.raraReminders) {
  if (item.timerId) clearTimeout(item.timerId);
}
fs.rmSync(dbDir, { recursive: true, force: true });
process.stdout.write("Time capsule E2E passed.\n");
