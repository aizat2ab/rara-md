import assert from "node:assert/strict";
import {
  _setOllamaRunnerForTest,
  formatLocalModelCatalog,
  installLocalOllamaModel,
} from "../../src/lib/rara-local-llm.js";

assert.match(formatLocalModelCatalog(), /deepseek-coder-6-7b.*deepseek-coder:6\.7b/);

let command;
let progress = 0;
_setOllamaRunnerForTest(async (args, onProgress) => {
  command = args;
  await onProgress("fake pull progress");
});
try {
  const installed = await installLocalOllamaModel("deepseek-coder-6-7b", {
    onProgress: async () => { progress += 1; },
  });
  assert.deepEqual(command, ["pull", "deepseek-coder:6.7b"]);
  assert.equal(progress, 2);
  assert.deepEqual(installed, {
    key: "ollama-deepseek-coder-6-7b",
    tag: "deepseek-coder:6.7b",
    sizeGiB: 3.8,
  });
  await assert.rejects(
    () => installLocalOllamaModel("https://example.test/model"),
    /ID model tidak ada di katalog aman/,
  );
} finally {
  _setOllamaRunnerForTest(null);
}

console.log("Local LLM installation unit test passed.");
