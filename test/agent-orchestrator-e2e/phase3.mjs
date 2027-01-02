import assert from "node:assert/strict";
import {
  agentTaskScope,
  createAgentTask,
  getAgentTask,
  recoverAgentTasks,
  updateAgentTask,
} from "../../src/lib/rara-agent-task-store.js";
import {
  canRunToolsInParallel,
  runAgentTool,
} from "../../src/lib/rara-agent-execution.js";

const settings = {};
const db = {
  setting(key, value) {
    if (value !== undefined) settings[key] = value;
    return settings[key];
  },
};
const alice = agentTaskScope("group@g.us", "alice@s.whatsapp.net");
const bob = agentTaskScope("group@g.us", "bob@s.whatsapp.net");

console.log("— persistent task state, scope isolation, and secret minimization —");
createAgentTask(db, { id: "a1", chat: "group@g.us", sender: "alice@s.whatsapp.net", task: "Riset kebijakan" });
updateAgentTask(db, alice, "a1", {
  status: "running",
  currentStep: "search",
  toolCalls: 1,
  results: [{ tool: "search", ok: true, msg: "Hasil tersedia" }],
});
assert.equal(getAgentTask(db, alice, "a1").status, "running");
assert.equal(getAgentTask(db, bob, "a1"), null);
assert.equal(recoverAgentTasks(db), 1);
assert.equal(getAgentTask(db, alice, "a1").status, "interrupted");
assert.equal(getAgentTask(db, alice, "a1").events.at(-1).status, "interrupted");
createAgentTask(db, {
  id: "a2",
  chat: "group@g.us",
  sender: "alice@s.whatsapp.net",
  task: "gunakan token=example-sensitive-value",
});
assert.match(getAgentTask(db, alice, "a2").task, /disembunyikan/);
assert.equal(JSON.stringify(settings).includes("example-sensitive-value"), false);

console.log("— result verification, safe retry, timeout, and cancellation —");
assert.deepEqual(
  await runAgentTool({}, async () => ({ ok: true, msg: "selesai" }), {}, { timeoutMs: 100 }),
  { ok: true, msg: "selesai" },
);
assert.equal(
  (await runAgentTool({}, async () => ({ msg: "tanpa status" }), {}, { timeoutMs: 100 })).ok,
  false,
);
let attempts = 0;
const retried = await runAgentTool({}, async () => {
  attempts++;
  return attempts === 1 ? { ok: false, msg: "temporary" } : { ok: true, msg: "recovered" };
}, {}, { timeoutMs: 100, retrySafe: true });
assert.equal(attempts, 2);
assert.equal(retried.ok, true);
assert.match((await runAgentTool({}, () => new Promise(() => {}), {}, { timeoutMs: 10 })).msg, /timeout/);
const controller = new AbortController();
const pending = runAgentTool({}, () => new Promise(() => {}), {}, { timeoutMs: 1000, signal: controller.signal });
setTimeout(() => controller.abort(), 5);
assert.match((await pending).msg, /dibatalkan/);
assert.equal(canRunToolsInParallel([{ tool: "readfile" }, { tool: "listfiles" }], (call) => call.tool !== "command"), true);
assert.equal(canRunToolsInParallel([{ tool: "readfile" }, { tool: "command" }], (call) => call.tool !== "command"), false);

console.log("Phase 3 orchestration checks: all passed.");
