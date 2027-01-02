import { containsSensitiveAuthInfo } from "./rara-memory-safety.js";

const SETTING_KEY = "raraAgentTasks";
const MAX_TASKS = 50;
const ACTIVE_STATES = new Set(["pending", "planning", "running", "waiting_for_approval"]);
const TASK_STATES = new Set([
  ...ACTIVE_STATES,
  "completed",
  "failed",
  "cancelled",
  "interrupted",
]);
const recoveredDatabases = new WeakSet();

export function agentTaskScope(chat, sender) {
  return chat && sender ? `${chat}::${sender}` : "";
}

function getStore(db) {
  const value = db?.setting?.(SETTING_KEY);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function safeText(value, maxLength, fallback = "") {
  const text = String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
  return containsSensitiveAuthInfo(text) ? fallback : text;
}

function addEvent(task) {
  const event = {
    at: Date.now(),
    status: task.status,
    step: safeText(task.currentStep, 100),
  };
  const previous = task.events?.at(-1);
  if (previous?.status === event.status && previous?.step === event.step) return;
  task.events = [...(task.events || []), event].slice(-30);
}

export function createAgentTask(db, { id, chat, sender, task }) {
  const scope = agentTaskScope(chat, sender);
  if (!scope || !id || !db?.setting) return null;
  const store = getStore(db);
  const record = {
    id: String(id).slice(0, 40),
    scope,
    chat: String(chat),
    sender: String(sender),
    task: safeText(task, 500, "[Permintaan disembunyikan karena berisi informasi autentikasi]"),
    status: "pending",
    currentStep: "",
    toolCalls: 0,
    results: [],
    events: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  addEvent(record);
  store[record.id] = record;
  const allTasks = Object.values(store)
    .filter((item) => item && typeof item === "object")
    .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  for (const old of allTasks.slice(0, Math.max(0, allTasks.length - MAX_TASKS))) delete store[old.id];
  const scoped = Object.values(store)
    .filter((item) => item?.scope === scope)
    .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  for (const old of scoped.slice(0, Math.max(0, scoped.length - 10))) delete store[old.id];
  db.setting(SETTING_KEY, store);
  return record;
}

export function updateAgentTask(db, scope, id, patch = {}) {
  if (!scope || !id || !db?.setting) return null;
  const store = getStore(db);
  const task = store[String(id)];
  if (!task || task.scope !== scope) return null;

  if (TASK_STATES.has(patch.status)) task.status = patch.status;
  if (Object.hasOwn(patch, "currentStep")) task.currentStep = safeText(patch.currentStep, 100);
  if (Number.isFinite(patch.toolCalls)) task.toolCalls = Math.max(0, Math.min(100, patch.toolCalls));
  if (Object.hasOwn(patch, "lastTool")) task.lastTool = safeText(patch.lastTool, 40);
  if (Object.hasOwn(patch, "error")) task.error = safeText(patch.error, 240, "Informasi error disembunyikan.");
  if (Array.isArray(patch.results)) {
    task.results = patch.results.slice(-10).map((result) => ({
      tool: safeText(result?.tool || result?.action, 40),
      ok: result?.ok === true,
      msg: safeText(result?.msg, 160, "Informasi hasil disembunyikan."),
    }));
  }
  task.updatedAt = Date.now();
  if (!ACTIVE_STATES.has(task.status)) task.finishedAt = task.updatedAt;
  addEvent(task);
  db.setting(SETTING_KEY, store);
  return task;
}

export function getAgentTask(db, scope, id = "") {
  if (!scope) return null;
  const store = getStore(db);
  if (id) {
    const task = store[String(id)];
    return task?.scope === scope ? task : null;
  }
  return Object.values(store)
    .filter((task) => task?.scope === scope)
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))[0] || null;
}

export function recoverAgentTasks(db) {
  if (!db?.setting || recoveredDatabases.has(db)) return 0;
  recoveredDatabases.add(db);
  const store = getStore(db);
  let recovered = 0;
  for (const task of Object.values(store)) {
    if (!task || !ACTIVE_STATES.has(task.status)) continue;
    task.status = "interrupted";
    task.currentStep = "Proses terhenti saat bot restart; aksi tidak dijalankan ulang otomatis.";
    task.updatedAt = Date.now();
    task.finishedAt = task.updatedAt;
    addEvent(task);
    recovered++;
  }
  if (recovered) db.setting(SETTING_KEY, store);
  return recovered;
}
