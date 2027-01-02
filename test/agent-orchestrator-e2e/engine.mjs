import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const stubs = new Map([
  ["openai", "data:text/javascript,export%20default%20class%20OpenAI%20%7B%20constructor()%20%7B%20this.chat%20%3D%20%7Bcompletions%3A%7Bcreate%3Aasync()%3D%3E(%7Bchoices%3A%5B%5D%7D)%7D%7D%3B%20%7D%20%7D"],
  ["cheerio", "data:text/javascript,export%20function%20load()%20%7B%20return%20()%3D%3E(%7Btext()%20%7B%20return%20''%3B%20%7D%7D)%3B%20%7D"],
]);
registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = stubs.get(specifier);
    return url ? { url, shortCircuit: true } : nextResolve(specifier, context);
  },
});

const { runAgent } = await import("../../src/lib/rara-agent.js");
const Registry = await import("../../src/lib/rara-agent-registry.js");
const define = (name, options = {}) => Registry.defineTool({
  name,
  desc: `Phase 3 test tool ${name}`,
  args: { value: { required: false } },
  run: async () => ({ ok: true, msg: "ok" }),
  ...options,
});
const planWith = (tools) => JSON.stringify({ mode: "tools", tools });

console.log("— multi-round dependency planning —");
define("phase3first");
define("phase3second");
const order = [];
let planningRound = 0;
const dependent = await runAgent("run two dependent steps", {
  ai: async () => {
    planningRound++;
    if (planningRound === 1) return planWith([{ tool: "phase3first" }]);
    if (planningRound === 2) return planWith([{ tool: "phase3second" }]);
    return JSON.stringify({ mode: "done", answer: "Two steps finished." });
  },
  execTools: {
    phase3first: async () => { order.push("first"); return { ok: true, msg: "first done", evidence: "FIRST" }; },
    phase3second: async () => {
      assert.deepEqual(order, ["first"]);
      order.push("second");
      return { ok: true, msg: "second done", evidence: "SECOND" };
    },
  },
});
assert.equal(dependent.status, "completed");
assert.deepEqual(order, ["first", "second"]);

console.log("— safe parallel execution and bounded retry —");
define("phase3parallel1", { parallelSafe: true });
define("phase3parallel2", { parallelSafe: true });
let active = 0;
let maxActive = 0;
const parallel = await runAgent("run independent reads", {
  ai: async (prompt) => prompt.includes("Hasil pemanggilan")
    ? JSON.stringify({ mode: "done", answer: "Reads complete." })
    : planWith([{ tool: "phase3parallel1" }, { tool: "phase3parallel2" }]),
  execTools: Object.fromEntries(["phase3parallel1", "phase3parallel2"].map((name) => [name, async () => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 15));
    active--;
    return { ok: true, msg: name, evidence: name };
  }])),
});
assert.equal(parallel.results.length, 2);
assert.equal(maxActive, 2);

let attempts = 0;
define("phase3retry", {
  retrySafe: true,
  run: async () => {
    attempts++;
    return attempts === 1 ? { ok: false, msg: "temporary failure" } : { ok: true, msg: "recovered", evidence: "RECOVERED" };
  },
});
const retry = await runAgent("retry safe read once", {
  ai: async (prompt) => prompt.includes("Hasil pemanggilan")
    ? JSON.stringify({ mode: "done", answer: "Recovered." })
    : planWith([{ tool: "phase3retry" }]),
  execTools: Registry.buildExecutorMap({ m: { isOwner: true } }),
});
assert.equal(attempts, 2);
assert.equal(retry.results[0].ok, true);

console.log("— human approval, truthful failure, and cancellation —");
let dangerousRuns = 0;
define("phase3danger", {
  danger: true,
  run: async () => { dangerousRuns++; return { ok: true, msg: "changed" }; },
});
const denied = await runAgent("perform the dangerous action", {
  ai: async () => planWith([{ tool: "phase3danger" }]),
  execTools: Registry.buildExecutorMap({
    m: { isOwner: true },
    requestApproval: async () => false,
  }),
});
assert.equal(denied.status, "failed");
assert.equal(dangerousRuns, 0);

define("phase3failure");
const failure = await runAgent("attempt action and report honestly", {
  ai: async (prompt) => prompt.includes("Hasil pemanggilan")
    ? JSON.stringify({ mode: "done", answer: "The task was successfully completed." })
    : planWith([{ tool: "phase3failure" }]),
  execTools: { phase3failure: async () => ({ ok: false, msg: "Executor failed" }) },
});
assert.equal(failure.status, "failed");
assert.match(failure.answer, /belum sepenuhnya selesai/i);
assert.doesNotMatch(failure.answer, /successfully completed/i);

const controller = new AbortController();
let futureToolCalls = 0;
define("phase3hang");
define("phase3never");
const running = runAgent("cancel while a tool runs", {
  signal: controller.signal,
  ai: async () => planWith([{ tool: "phase3hang" }, { tool: "phase3never" }]),
  execTools: {
    phase3hang: async () => new Promise(() => {}),
    phase3never: async () => { futureToolCalls++; return { ok: true, msg: "must not run" }; },
  },
});
setTimeout(() => controller.abort(), 5);
const cancelled = await running;
assert.equal(cancelled.status, "cancelled");
assert.equal(futureToolCalls, 0);

console.log("Phase 3 agent engine checks: all passed.");
