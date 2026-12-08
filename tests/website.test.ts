import test from "node:test";
import assert from "node:assert/strict";
import { websiteFixture, screenHtml } from "./fixtures/website";
import {
  WebsiteClient,
  discoverProfile,
  filterDefinitions,
  websitePage,
  websiteDetail,
  isLogin,
  inferredMapping,
  WebsiteAuthError,
} from "../lib/server/website-client";
import { websiteSchema, relativePath } from "../lib/website";
import { defaultSource } from "../lib/portal";
import type { StoredSource } from "../lib/server/connectors";
test("website paths and filter mappings reject cross-origin, traversal and reserved parameters", () => {
  for (const path of [
    "//evil.example/a",
    "https://evil.example",
    "/../admin",
    "/a%2fb",
    "/a?token=x",
    "/a\\b",
  ])
    assert.equal(relativePath.safeParse(path).success, false, path);
  assert.equal(
    websiteSchema.safeParse({
      filters: [{ id: "q", label: "Query", param: "Password" }],
    }).success,
    false,
  );
});
test("screen inspection reads declarative Kendo transport, filter controls and canonical fields without eval", () => {
  assert.equal(
    isLogin(
      '<form id="change-password"><input type="password" name="NewPassword"></form>',
    ),
    false,
  );
  const p = discoverProfile(screenHtml, websiteSchema.parse({}));
  assert.equal(p.dataPath, "/web/read");
  assert.equal(p.filters.length, 2);
  assert.equal(p.filters[0].param, "faculty");
  assert.equal(inferredMapping(screenHtml).code, "student_code");
  assert.equal(inferredMapping(screenHtml).ward, "ward");
  assert.equal(
    discoverProfile("<script>customFetch()</script>", websiteSchema.parse({}))
      .dataPath,
    "",
  );
});
test("MVC login obtains CSRF and encrypted password, reuses cookie and queries real pages with source filters", async () => {
  const fixture = websiteFixture();
  await new Promise<void>((r) => fixture.server.listen(0, "127.0.0.1", r));
  const port = (fixture.server.address() as any).port;
  const input = defaultSource();
  const source: StoredSource = {
    ...input,
    id: "fixture-source",
    institution_id: "fixture-unit",
    kind: "website",
    secret_cipher: null,
    config: {
      ...input.config,
      mapping: {},
      baseUrl: `http://127.0.0.1:${port}`,
    },
  };
  const rules = [
    { kind: "api" as const, hostname: "127.0.0.1", allow_private: true },
  ];
  try {
    const client = new WebsiteClient(source, rules);
    const html = await client.login({
      username: "fixture-user",
      password: "fixture-password",
    });
    assert.equal(fixture.logins, 1);
    const p = discoverProfile(html, source.config.website);
    const defs = await filterDefinitions(client, html, p);
    assert.equal(defs[0].options![0].value, "it");
    const page = await websitePage(
      client,
      html,
      p,
      source.config,
      { faculty: "it" },
      2,
      10,
    );
    assert.equal(page.total, 27);
    assert.equal(page.students.length, 10);
    assert.equal(page.students[0].code, "00021");
    assert.equal(fixture.calls[0].faculty, "it");
    const detail = await websiteDetail(
      client,
      html,
      { ...p, detailPath: "/web/detail" },
      source.config,
      "00001",
    );
    assert.equal(detail.student.address, "Địa chỉ mẫu");
    const next = new WebsiteClient(source, rules, client.serialize());
    assert.ok((await next.screen()).includes("kendoGrid"));
    assert.equal(fixture.logins, 1);
    await assert.rejects(
      () => client.request("https://evil.example/a"),
      /domain khác/,
    );
    fixture.setMode("html");
    await assert.rejects(
      () => websitePage(client, html, p, source.config, {}, 1, 10),
      /JSON/,
    );
    fixture.setMode("expired");
    await assert.rejects(() => client.screen(), WebsiteAuthError);
    fixture.setMode("confirm");
    await assert.rejects(
      () =>
        new WebsiteClient(source, rules).login({
          username: "fixture-user",
          password: "fixture-password",
        }),
      /không tự ngắt/,
    );
  } finally {
    fixture.server.closeAllConnections();
    await new Promise<void>((r) => fixture.server.close(() => r()));
  }
});
