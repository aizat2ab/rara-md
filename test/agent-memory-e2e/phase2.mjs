import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  addMemory,
  clearUserMemories,
  extractMemories,
  isMemoryOn,
  listMemories,
  memoryBlock,
  relevantMemories,
  removeMemory,
  resetMemories,
  toggleMemory,
  updateMemory,
  _setMemoryAiForTest,
} from "../../src/lib/rara-memory.js";
import {
  agentConversationKey,
  appendTurn,
  getSession,
  clearAgentSessionsForUser,
  _flushSessionsForTest,
  _setSessionPathForTest,
} from "../../src/lib/rara-ai-session.js";
import {
  getAgentHistoryEntries,
  saveAgentHistory,
} from "../../src/lib/rara-agent-history.js";

const settings = {};
const db = {
  setting(key, value) {
    if (value !== undefined) settings[key] = value;
    return settings[key];
  },
};
const alice = "alice@s.whatsapp.net";
const bob = "bob@s.whatsapp.net";
const group = "group@g.us";

console.log("— per-user profile memory, relevance, update, and privacy —");
resetMemories(db, alice);
resetMemories(db, bob);
assert.equal(addMemory(db, alice, "user suka kopi susu", { category: "preference" }), true);
assert.equal(addMemory(db, alice, "user sedang mengembangkan proyek Rara", { category: "project" }), true);
assert.equal(addMemory(db, bob, "user suka teh hijau", { category: "preference" }), true);
assert.equal(listMemories(db, bob).some((fact) => fact.text.includes("kopi")), false);
assert.deepEqual(relevantMemories(db, alice, "kopi", 5).map((fact) => fact.category), ["preference"]);
assert.equal(relevantMemories(db, alice, "topik yang sama sekali tidak cocok", 5).length, 0);
assert.equal(memoryBlock(db, alice, "kopi").includes("proyek Rara"), false);
assert.equal(memoryBlock(db, alice, "").length, 0);
assert.match(memoryBlock(db, alice, "What do you remember about me?"), /kopi susu/);
assert.doesNotMatch(memoryBlock(db, alice, "What do you remember about me?"), /teh hijau/);

console.log("— sensitive-memory rejection and legacy-data cleanup —");
assert.equal(addMemory(db, alice, "password saya adalah test-password"), false);
assert.equal(addMemory(db, alice, "credential token=not-a-real-token"), false);
settings.raraMemory[alice].facts.push({ text: "API key: abcdefghijklmnop", ts: 1 });
assert.equal(listMemories(db, alice).some((fact) => /API key/i.test(fact.text)), false);
assert.equal(updateMemory(db, alice, 1, "password: do-not-save"), false);

console.log("— explicit and automatic correction plus category retention —");
assert.equal(updateMemory(db, alice, 1, "user lebih suka kopi hitam", { category: "preference" }), true);
assert.equal(listMemories(db, alice)[0].text, "user lebih suka kopi hitam");
assert.equal(listMemories(db, alice)[0].category, "preference");
assert.equal(addMemory(db, alice, "user tinggal di Jakarta", { category: "profile" }), true);
let correctionPrompt = "";
_setMemoryAiForTest(async (prompt) => {
  correctionPrompt = prompt;
  return JSON.stringify({
    facts: [],
    updates: [{
      old: "user tinggal di Jakarta",
      text: "user tinggal di Bandung",
      category: "profile",
    }],
  });
});
assert.equal(await extractMemories(db, alice, "Sebenarnya sekarang saya tinggal di Bandung", "Siap, aku catat."), 1);
assert.match(correctionPrompt, /user tinggal di Jakarta/);
assert.equal(listMemories(db, alice).some((fact) => fact.text === "user tinggal di Bandung"), true);
assert.equal(listMemories(db, alice).some((fact) => fact.text === "user tinggal di Jakarta"), false);
assert.equal(removeMemory(db, alice, 2), true);
assert.equal(listMemories(db, alice).some((fact) => fact.text.includes("proyek Rara")), false);

_setMemoryAiForTest(async () => JSON.stringify([
  { text: "user merawat tanaman monstera", category: "activity" },
]));
assert.equal(await extractMemories(db, alice, "Saya mulai merawat monstera", "Bagus."), 1);
assert.equal(listMemories(db, alice).some((fact) => fact.text.includes("monstera")), true);

console.log("— memory toggle stops extraction and recall —");
let aiCalls = 0;
_setMemoryAiForTest(async () => { aiCalls++; return '{"facts":[],"updates":[]}'; });
toggleMemory(db, alice, false);
assert.equal(isMemoryOn(db, alice), false);
assert.equal(memoryBlock(db, alice, "Bandung"), "");
assert.match(memoryBlock(db, alice, "What do you remember about me?"), /Memori dinonaktifkan/);
assert.equal(await extractMemories(db, alice, "user moved again", "okay"), 0);
assert.equal(aiCalls, 0);

console.log("— conversation keys, history isolation, reset scope, and persistence —");
const aliceGroupKey = agentConversationKey(alice, group, true);
const bobGroupKey = agentConversationKey(bob, group, true);
assert.notEqual(aliceGroupKey, bobGroupKey);
assert.notEqual(aliceGroupKey, agentConversationKey(alice, "other-group@g.us", true));
assert.equal(agentConversationKey(alice, alice, false), `agent:${alice}`);
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rara-memory-phase2-"));
const sessionPath = path.join(tempDir, "ai", "sessions.json");
_setSessionPathForTest(sessionPath);
appendTurn(aliceGroupKey, "remember my coffee preference", "You prefer coffee.");
appendTurn(bobGroupKey, "remember my tea preference", "You prefer tea.");
appendTurn(aliceGroupKey, "token=not-a-real-token", "This turn should not be stored.");
assert.equal(getSession(aliceGroupKey).length, 2);

saveAgentHistory(db, group, alice, "research coffee", "research", "Found coffee options.");
saveAgentHistory(db, group, bob, "research tea", "research", "Found tea options.");
assert.equal(getAgentHistoryEntries(db, group, alice)[0].task, "research coffee");
assert.equal(getAgentHistoryEntries(db, group, bob)[0].task, "research tea");
assert.equal(saveAgentHistory(db, group, alice, "token=not-a-real-token", "tools", "done"), false);

_flushSessionsForTest();
assert.equal(fs.existsSync(sessionPath), true);
assert.equal(fs.readFileSync(sessionPath, "utf8").includes("not-a-real-token"), false);
_setSessionPathForTest(sessionPath);
assert.equal(getSession(aliceGroupKey).length, 2);

const legacyPath = path.join(tempDir, "legacy.json");
fs.writeFileSync(legacyPath, JSON.stringify({
  "agent:legacy-user": [
    { role: "user", content: "token=not-a-real-token", ts: Date.now() },
    { role: "assistant", content: "Coffee is your preference.", ts: Date.now() },
  ],
}));
_setSessionPathForTest(legacyPath);
assert.deepEqual(getSession("agent:legacy-user").map((entry) => entry.role), ["assistant"]);
_flushSessionsForTest();
assert.equal(fs.readFileSync(legacyPath, "utf8").includes("not-a-real-token"), false);

_setSessionPathForTest(sessionPath);
clearUserMemories(db, alice);
assert.equal(listMemories(db, alice).length, 0);
assert.equal(isMemoryOn(db, alice), false);
assert.equal(getSession(aliceGroupKey).length, 0);
assert.equal(getSession(bobGroupKey).length, 2);
assert.equal(getAgentHistoryEntries(db, group, alice).length, 0);
assert.equal(getAgentHistoryEntries(db, group, bob).length, 1);
_flushSessionsForTest();
fs.rmSync(tempDir, { recursive: true, force: true });

_setMemoryAiForTest(null);
console.log("Phase 2 memory checks: all passed.");
