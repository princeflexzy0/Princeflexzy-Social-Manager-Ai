"use strict";
// Standalone: node --test backend/tests/video-moneyprinter.test.js
const test = require("node:test");
const assert = require("node:assert");
const { createClient } = require("../services/video/moneyPrinterTurboClient");

function mockFetch(calls) {
  return async (url, opts) => {
    calls.push({ url, opts });
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: { task_id: "t1", state: 1 } }) };
  };
}

test("full API surface hits upstream paths with api key", async () => {
  const calls = [];
  const c = createClient({ baseUrl: "http://mpt:8080/", apiKey: "k", fetchImpl: mockFetch(calls) });
  await c.ping(); await c.createScript({ video_subject: "x" });
  await c.createTerms({}); await c.createSocialMetadata({});
  await c.createVideo({ video_subject: "x" }); await c.createSubtitle({});
  await c.createAudio({}); await c.listTasks(2, 5); await c.getTask("a/b");
  await c.deleteTask("t1"); await c.listMusics(); await c.listMaterials();
  const paths = calls.map((x) => `${x.opts.method} ${x.url.replace("http://mpt:8080", "")}`);
  assert.deepStrictEqual(paths, [
    "GET /ping", "POST /api/v1/scripts", "POST /api/v1/terms",
    "POST /api/v1/social-metadata", "POST /api/v1/videos",
    "POST /api/v1/subtitle", "POST /api/v1/audio",
    "GET /api/v1/tasks?page=2&page_size=5", "GET /api/v1/tasks/a%2Fb",
    "DELETE /api/v1/tasks/t1", "GET /api/v1/musics", "GET /api/v1/video_materials",
  ]);
  assert.strictEqual(calls[4].opts.headers["x-api-key"], "k");
});

test("waitForTask returns completed task", async () => {
  const c = createClient({ fetchImpl: mockFetch([]) });
  const task = await c.waitForTask("t1", { intervalMs: 1 });
  assert.strictEqual(task.state, 1);
});

test("upstream error surfaces status", async () => {
  const c = createClient({ fetchImpl: async () => ({ ok: false, status: 503, text: async () => "{}" }) });
  await assert.rejects(() => c.createVideo({}), /503/);
});
