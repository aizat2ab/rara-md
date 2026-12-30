import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
process.chdir(root);
const { initDatabase, getDatabase } = await import(`${root}/src/lib/rara-database.js`);
const { fromSC } = await import(`${root}/src/lib/styler.js`);
const { handler: autopulse, restoreAutoPulse, trackMessage } = await import(`${root}/plugins/smart/autopulse.js`);
const { handler: botdoctor } = await import(`${root}/plugins/bot/botdoctor.js`);
const { handler: alwaysonline } = await import(`${root}/plugins/owner/alwaysonline.js`);
const { handler: dashboard } = await import(`${root}/plugins/owner/dashboard.js`);
const { handler: statussave } = await import(`${root}/plugins/owner/statussave.js`);
const { handler: guild } = await import(`${root}/plugins/rpg/guildwar.js`);
const { handler: skill } = await import(`${root}/plugins/ai-agent/skill.js`);
const { handler: transfoto } = await import(`${root}/plugins/tools/transfoto.js`);
const { handler: transdoc } = await import(`${root}/plugins/tools/transdoc.js`);
const {
  ensureBotDoctorState,
  processBotDoctorTick,
  _setDoctorOwnerJidForTest,
} = await import(`${root}/src/lib/rara-botdoctor.js`);

const dbDir = `/tmp/rara-no-api-key-${Date.now()}`;
fs.mkdirSync(dbDir, { recursive: true });
await initDatabase(`${dbDir}/db.json`);

let replies = [];
const sock = { sendMessage: async () => ({ key: { id: "mock" } }) };
function message(text, extra = {}) {
  return {
    text,
    prefix: ".",
    command: "",
    sender: "62812@s.whatsapp.net",
    pushName: "Tester",
    chat: "test-group@g.us",
    isGroup: true,
    react: async () => {},
    reply: async (value) => replies.push(String(value)),
    ...extra,
  };
}
const normalizedReply = () => fromSC(replies.at(-1) || "").toLowerCase();

try {
  const db = getDatabase();

  db.setting("alwaysOnline", { enabled: true, intervalMin: 10 });
  replies = [];
  await alwaysonline(message("off"), { sock });
  assert.equal(db.setting("alwaysOnline").enabled, false, "alwaysonline off uses the first argument");

  replies = [];
  await statussave(message("on"), { sock });
  assert.equal(db.setting("autoStatusDownload").enabled, true, "statussave on uses the first argument");

  replies = [];
  await botdoctor(message("on 22:30"), { sock });
  const doctorState = ensureBotDoctorState(db);
  assert.equal(doctorState.sched.on, true, "botdoctor on is recognized");
  assert.equal(doctorState.sched.jam, "22:30", "botdoctor reads the schedule argument");
  _setDoctorOwnerJidForTest(() => null);
  assert.equal(await processBotDoctorTick(sock, Date.UTC(2026, 0, 1, 15, 30)), true, "enabled botdoctor schedule fires at its configured WIB time");
  _setDoctorOwnerJidForTest(null);

  replies = [];
  await dashboard(message("token", { isGroup: true }));
  assert.ok(normalizedReply().includes("token gak bisa dilihat di grup"), "dashboard recognizes token subcommand and blocks group disclosure");

  replies = [];
  await skill(message("count"), { sock });
  assert.ok(normalizedReply().includes("total skill terpasang"), "skill count is recognized");

  replies = [];
  await transfoto(message("en", {
    isImage: true,
    quoted: { type: "imageMessage", mimetype: "image/png", download: async () => Buffer.alloc(0) },
  }), { sock, config: { command: { prefix: "." } } });
  assert.ok(normalizedReply().includes("gagal download gambar"), "transfoto accepts target language before image validation");

  replies = [];
  await transdoc(message("en", {
    quoted: { type: "documentMessage", fileName: "test.txt", mimetype: "text/plain", download: async () => Buffer.alloc(1) },
  }), { sock, config: { command: { prefix: "." } } });
  assert.ok(normalizedReply().includes("gagal download dokumen"), "transdoc accepts target language before document validation");

  replies = [];
  await guild(message("top"), { sock });
  assert.ok(normalizedReply().includes("belum ada guild di seluruh bot"), "guild top is recognized");

  replies = [];
  await autopulse(message("on"), { sock, db });
  assert.equal(db.setting("autopulse")["test-group@g.us"].enabled, true, "autopulse on is recognized");
  trackMessage(db, "test-group@g.us", "62812@s.whatsapp.net", Date.UTC(2026, 0, 1, 18, 30));
  const pulseStats = db.setting("autopulse")["test-group@g.us"].stats;
  assert.equal(pulseStats.perHour["1"], 1, "autopulse groups message hours in WIB");
  assert.equal(pulseStats.perDay["2026-01-02"], 1, "autopulse groups message dates in WIB");
  assert.equal(pulseStats.perWeekday.Jum, 1, "autopulse groups weekdays in WIB");
  replies = [];
  await autopulse(message("track"), { sock, db });
  assert.ok(normalizedReply().includes("total tracked: 2"), "manual tracking reports the incremented total");
  assert.equal(restoreAutoPulse(db, sock), 1, "enabled autopulse schedule is restored");
  await autopulse(message("off"), { sock, db });
  assert.equal(db.setting("autopulse")["test-group@g.us"].enabled, false, "autopulse off stops and persists");
  replies = [];
  await autopulse(message("setcron 61 88 * * *"), { sock, db });
  assert.ok(normalizedReply().includes("cron gak valid"), "invalid cron expression is rejected");

  process.stdout.write("No-API-key command regression checks passed.\n");
} finally {
  await autopulse(message("off"), { sock, db: getDatabase() }).catch(() => {});
  fs.rmSync(dbDir, { recursive: true, force: true });
}
