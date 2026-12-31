import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  _setPanelStoreForTest,
  clearPanelField,
  getPanel,
  isValidPanelNum,
  listPanels,
  setPanelConfig,
  setPanelField,
  testPanelConnection,
} from "../../src/lib/panel/index.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "panel-config-e2e-"));
const storePath = path.join(dir, "panels.json");
_setPanelStoreForTest(storePath);
globalThis.__NOVA_PTERO_CONFIG__ = {};

try {
  assert.equal(isValidPanelNum("100"), true);
  assert.equal(isValidPanelNum("101"), false);
  assert.equal(isValidPanelNum("1oops"), false);
  assert.equal(isValidPanelNum("0"), false);

  const saved = setPanelConfig(100, {
    domain: "https://panel.example.test/",
    apikey: "ptla_private",
    capikey: "ptlc_private",
    egg: "15",
    nestid: "5",
    location: "1",
  });
  assert.equal(saved.success, true);
  assert.equal(saved.fields.domain, "https://panel.example.test");
  assert.equal(getPanel(100).apikey, "ptla_private");
  assert.ok(listPanels().includes("v100"));

  const before = fs.readFileSync(storePath, "utf8");
  assert.equal(setPanelConfig(100, {
    domain: "javascript:alert(1)",
    apikey: "ptla_should_not_persist",
  }).success, false);
  assert.equal(fs.readFileSync(storePath, "utf8"), before);
  assert.equal(setPanelField("1oops", "apikey", "ptla_invalid").success, false);
  assert.equal(setPanelField(1, "apikey", "wrong-prefix").success, false);
  assert.equal(setPanelField(1, "capikey", "ptla_not-client").success, false);
  assert.equal(setPanelField(1, "egg", "egg-id").success, false);
  assert.equal(clearPanelField(100, "unknown").success, false);
  assert.equal(fs.statSync(storePath).mode & 0o777, 0o600);

  let request;
  const result = await testPanelConnection(100, {
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        status: 200,
        json: async () => ({ object: "list", data: [{ attributes: { id: 1 } }], meta: { pagination: { total: 42 } } }),
      };
    },
  });
  assert.deepEqual(result, { ok: true, visibleServers: 1, totalServers: 42 });
  assert.equal(request.url, "https://panel.example.test/api/application/servers?per_page=1");
  assert.equal(request.options.headers.Authorization, "Bearer ptla_private");

  assert.match((await testPanelConnection(100, {
    fetchImpl: async () => ({ ok: false, status: 401 }),
  })).error, /HTTP 401/);
  assert.match((await testPanelConnection(100, {
    fetchImpl: async () => { throw new Error("ptla_private must not leak"); },
  })).error, /Tidak dapat menghubungi panel/);
  assert.doesNotMatch(JSON.stringify(await testPanelConnection(100, {
    fetchImpl: async () => { throw new Error("ptla_private must not leak"); },
  })), /ptla_private/);

  assert.equal(clearPanelField(100, "capikey").success, true);
  assert.equal(getPanel(100).capikey, null);

  fs.writeFileSync(storePath, "{broken", "utf8");
  assert.throws(() => setPanelField(1, "domain", "https://safe.example.test"), /data lama tidak ditimpa/);
  assert.equal(fs.readFileSync(storePath, "utf8"), "{broken");

  console.log("Panel configuration E2E passed.");
} finally {
  _setPanelStoreForTest(null);
  delete globalThis.__NOVA_PTERO_CONFIG__;
  fs.rmSync(dir, { recursive: true, force: true });
}
