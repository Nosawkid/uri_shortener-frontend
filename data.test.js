import test from "node:test";
import assert from "node:assert/strict";
import { api, remaining, rememberLink, publicOrigin } from "./data.js";

test("public links and authenticated QR requests", async (t) => {
  globalThis.sessionStorage = { token: "test" };
  const url = "https://go.example/abc";
  assert.equal(rememberLink(url), url);
  assert.equal(publicOrigin(), "https://go.example");
  assert.throws(() => rememberLink("javascript:void(0)"));
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async (path, options) => {
      const req = new Request("https://app.example" + path, options);
      assert.equal(req.headers.get("authorization"), "Bearer test");
      assert.equal(req.body, null);
      assert.equal(new URL(req.url).searchParams.get("url"), url);
      return new Response("png", { headers: { "Content-Type": "image/png" } });
    },
  );
  const path = "/urls/qr?" + new URLSearchParams({ url });
  assert.equal((await api(path)).type, "image/png");
  fetchMock.mock.mockImplementation(async () =>
    Response.json({ error: "Rate limit exceeded" }, { status: 429 }),
  );
  await assert.rejects(api(path), /Rate limit/);
  assert.ok(remaining("/urls/qr") >= 59);
  await assert.rejects(api("/urls/qr?url=another"), /Rate limit/);
  assert.equal(fetchMock.mock.callCount(), 2);
  fetchMock.mock.mockImplementation(
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "12" } }),
  );
  await assert.rejects(api("/urls/", { original_link: url }), /12 seconds/);
});
