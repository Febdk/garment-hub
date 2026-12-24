process.env.NODE_ENV = "test";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../../src/app");
const {
  startTestServer,
  closeTestServer,
  request,
} = require("../helpers/http");

test("fondasi Express: health, auth, 404 API, SPA fallback, CORS, dan error JSON", async (t) => {
  const healthyDb = { query: async () => [[{ ok: 1 }]] };
  const app = createApp({ database: healthyDb });
  const { server, baseUrl } = await startTestServer(app);
  t.after(() => closeTestServer(server));

  await t.test("health check melaporkan database up", async () => {
    const res = await request(baseUrl, "/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.status, "ok");
    assert.equal(res.data.database, "up");
  });

  await t.test("header x-powered-by dinonaktifkan dan CSP tersedia", async () => {
    const res = await request(baseUrl, "/api/health");
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.match(
      res.headers.get("content-security-policy") || "",
      /connect-src 'self'/,
    );
  });

  await t.test("endpoint API tidak dikenal mengembalikan JSON 404", async () => {
    const res = await request(baseUrl, "/api/tidak-ada");
    assert.equal(res.status, 404);
    assert.deepEqual(res.data, { error: "Endpoint API tidak ditemukan." });
  });

  await t.test("token tidak ada atau invalid menghasilkan 401", async () => {
    const missing = await request(baseUrl, "/api/verify-token");
    assert.equal(missing.status, 401);
    assert.equal(missing.data.error, "Akses ditolak. Token tidak ditemukan.");

    const invalid = await request(baseUrl, "/api/verify-token", {
      token: "token-palsu",
    });
    assert.equal(invalid.status, 401);
    assert.equal(
      invalid.data.error,
      "Token tidak valid atau sudah kadaluarsa.",
    );
  });

  await t.test("JSON tidak valid menghasilkan 400 JSON", async () => {
    const response = await fetch(`${baseUrl}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{tidak-valid",
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Format JSON tidak valid." });
  });

  await t.test("origin CORS yang tidak diizinkan ditolak 403 JSON", async () => {
    const res = await request(baseUrl, "/api/health", {
      headers: { Origin: "https://evil.invalid" },
    });
    assert.equal(res.status, 403);
    assert.match(res.data.error, /tidak diizinkan oleh CORS/);
  });

  await t.test("route SPA mendapat index.html", async () => {
    const res = await request(baseUrl, "/halaman-spa");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") || "", /text\/html/);
    assert.match(res.text, /id="app"/);
  });

  await t.test("aset statis yang tidak ada tidak jatuh ke index.html", async () => {
    const res = await request(baseUrl, "/asset-tidak-ada.js");
    assert.equal(res.status, 404);
    assert.equal(res.text, "Not Found");
  });
});

test("health check mengembalikan 503 ketika database tidak tersedia", async (t) => {
  const failingDb = {
    query: async () => {
      throw new Error("database down");
    },
  };
  const app = createApp({ database: failingDb });
  const { server, baseUrl } = await startTestServer(app);
  t.after(() => closeTestServer(server));

  const res = await request(baseUrl, "/api/health");
  assert.equal(res.status, 503);
  assert.equal(res.data.status, "degraded");
  assert.equal(res.data.database, "down");
});