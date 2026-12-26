// Run with node --test scripts/profile-save.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
const source = readFileSync(require.resolve("../components/ui/profile/profile-save.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const lib = {};
new Function("exports", compiled)(lib);
const { editPatch, createDraft, fileJob, remoteFile } = lib;
const tick = () => new Promise(resolve => setImmediate(resolve));
const field = value => editPatch("city", { city: value });

test("patches contain only the edited field and never carry financial or verification flags", () => {
  for (const key of ["kycStatus", "isBankVerified", "commissionRuleId", "documents", "status", "totalPaidOut"]) {
    assert.equal(editPatch(key, { [key]: 1 }), undefined);
  }
  assert.deepEqual(editPatch("phone", { phone: "123", email: "unchanged" }),
    { target: "user", field: "contact", value: "123" });
  assert.equal(editPatch("lastName", { firstName: "Test", lastName: " User " }).value, "Test User");
  assert.equal(editPatch("panNumber", { panNumber: " ABC " }).value, "ABC");
});

test("typing coalesces, invalid edits cancel pending work and cannot block other fields", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const log = [];
  let state;
  const draft = createDraft(async patch => log.push(patch.value), next => { state = next; });
  draft.change(field("F"), true);
  draft.change(field("Final"), true);
  draft.change(editPatch("phone", { phone: "1234567890" }), true);
  draft.change(editPatch("phone", { phone: "123" }), false);
  t.mock.timers.tick(700);
  await tick();
  assert.deepEqual(log, ["Final"]);
  assert.deepEqual(state.invalid, ["contact"]);
});

test("older response cannot overwrite a later edit, even on failure", async () => {
  const log = [];
  let reject, state;
  const draft = createDraft(patch => {
    log.push(patch.value);
    if (log.length === 1) return new Promise((_, fail) => { reject = fail; });
    return Promise.resolve();
  }, next => { state = next; });
  draft.change(field("old"), true);
  draft.flush();
  draft.change(field("new"), true);
  draft.flush();
  assert.deepEqual(log, ["old"]);
  reject(new Error("offline"));
  await tick();
  assert.deepEqual(log, ["old", "new"]);
  assert.deepEqual(state.failed, []);
  assert.equal(state.pending, false);
});

test("failed edits are retried without resending other fields", async () => {
  let tries = 0, state;
  const draft = createDraft(async () => { if (++tries === 1) throw Error(); }, next => { state = next; });
  draft.change(field("Test"), true);
  draft.flush();
  await tick();
  assert.deepEqual(state.failed, ["city"]);
  draft.retry();
  await tick();
  assert.equal(tries, 2);
  assert.deepEqual(state.failed, []);
});

test("upload is followed by immediate save, failed save can reuse the remote URL", async () => {
  let uploads = 0;
  const writes = [], stages = [];
  const job = fileJob({ uri: "file:///test.jpg" }, async () => {
    uploads++;
    return "https://example.org/image.jpg";
  }, async url => {
    writes.push(url);
    if (writes.length === 1) throw Error("save failed");
  });
  await assert.rejects(job(stage => stages.push(stage)));
  await job(stage => stages.push(stage));
  assert.deepEqual(stages, ["uploading", "saving", "saving"]);
  assert.equal(uploads, 1);
  assert.deepEqual(writes, ["https://example.org/image.jpg", "https://example.org/image.jpg"]);
});

test("reject local paths, missing URLs and failed uploads without changing the old file", async () => {
  let writes = 0;
  for (const url of [undefined, "", "file:///test", "content://image", "javascript:alert(1)"]) {
    assert.equal(remoteFile(url), null);
    await assert.rejects(fileJob({}, async () => url, async () => { writes++; })(() => {}));
  }
  assert.equal(writes, 0);
});

test("removal does not upload an empty file", async () => {
  let removed = false;
  await fileJob(null, () => assert.fail(), async url => { removed = url === null; })(() => {});
  assert.equal(removed, true);
});

test("email, account number and clears save after a pause without blur or keyboard dismissal", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const writes = [];
  let state;
  const draft = createDraft(async patch => writes.push(patch.value), next => { state = next; });
  const type = (key, value) => draft.change(editPatch(key, { [key]: value }), true);
  type("accountNumber", "123456789");
  type("email", "example@example.co");
  t.mock.timers.tick(1000);
  type("accountNumber", "12345678901");
  type("email", "example@example.com");
  type("city", "");
  t.mock.timers.tick(1499);
  assert.deepEqual(writes, []);
  assert.equal(state.pending, true);
  t.mock.timers.tick(1);
  await tick();
  assert.deepEqual(writes, ["12345678901", "example@example.com", null]);
  assert.equal(state.pending, false);
  assert.equal(state.saved, true);
  draft.flush();
  assert.equal(writes.length, 3);
});

test("continuous typing saves the latest edit at the deadline and trails the last keystroke", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const writes = [];
  const draft = createDraft(async patch => writes.push(patch.value), () => {});
  for (let i = 1; i <= 6; i++) {
    draft.change(field(String(i)), true);
    assert.deepEqual(writes, []);
    t.mock.timers.tick(500);
  }
  await tick();
  assert.deepEqual(writes, ["6"]);
  draft.change(field("7"), true);
  t.mock.timers.tick(800);
  assert.deepEqual(writes, ["6"]);
  draft.change(field("8"), true);
  t.mock.timers.tick(699);
  assert.deepEqual(writes, ["6"]);
  t.mock.timers.tick(1);
  assert.deepEqual(writes, ["6", "8"]);
});

test("slow network serializes changes per field and drops superseded values without a flush", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const writes = [];
  let finish;
  const draft = createDraft(patch => {
    writes.push(patch.value);
    if (writes.length === 1) return new Promise(resolve => { finish = resolve; });
    return Promise.resolve();
  }, () => {});
  draft.change(field("A"), true);
  t.mock.timers.tick(700);
  draft.change(field("B"), true);
  draft.change(field("C"), true);
  draft.change(editPatch("state", { state: "Delhi" }), true);
  t.mock.timers.tick(1800);
  assert.deepEqual(writes, ["A", "Delhi"]);
  finish();
  await tick();
  assert.deepEqual(writes, ["A", "Delhi", "C"]);
});

test("valid prefixes are not sent mid-typing and invalid input cancels a pending save", t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const writes = [];
  const draft = createDraft(async patch => writes.push(patch.value), () => {});
  for (let n = 9; n <= 14; n++) {
    draft.change(editPatch("accountNumber", { accountNumber: "1".repeat(n) }), true);
    t.mock.timers.tick(900);
  }
  draft.change(editPatch("accountNumber", { accountNumber: "1" }), false);
  t.mock.timers.tick(5000);
  draft.flush();
  assert.deepEqual(writes, []);
});
