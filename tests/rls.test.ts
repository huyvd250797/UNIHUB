import { fixtureDatabase } from "./fixtures/database";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const admin = "11111111-1111-4111-8111-111111111111",
  viewer = "22222222-2222-4222-8222-222222222222",
  manager = "33333333-3333-4333-8333-333333333333";
const epu = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  dntu = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
test("migration enforces tenant RLS and denies self-escalation and direct secret access", async () => {
  const db = await fixtureDatabase();
  try {
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${viewer}',false)`,
    );
    const units = await db.query("select slug from unihub_institutions");
    assert.deepEqual(units.rows, [{ slug: "epu" }]);
    await assert.rejects(
      () => db.query("select * from unihub_sources"),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query("update unihub_profiles set is_global_admin=true"),
      /permission denied/,
    );
    await assert.rejects(
      () =>
        db.query(
          `insert into unihub_memberships values('${dntu}','${viewer}','unit_admin',true)`,
        ),
      /permission denied/,
    );
    await db.exec(
      `select set_config('request.jwt.claim.sub','${manager}',false)`,
    );
    await assert.rejects(
      () => db.query("select secret_cipher from unihub_sources"),
      /permission denied/,
    );
    await db.exec(
      `select set_config('request.jwt.claim.sub','${admin}',false)`,
    );
    assert.equal(
      (await db.query("select * from unihub_institutions")).rows.length,
      2,
    );
  } finally {
    await db.close();
  }
});
test("primary-source save is atomic and never changes another institution", async () => {
  const db = await fixtureDatabase();
  const ids = [
    "44444444-4444-4444-8444-444444444444",
    "55555555-5555-4555-8555-555555555555",
    "66666666-6666-4666-8666-666666666666",
  ];
  const data = {
    name: "Nguồn A",
    kind: "api",
    enabled: true,
    is_primary: true,
    config: {},
  };
  try {
    for (const [i, unit] of [
      [0, epu],
      [1, dntu],
      [2, epu],
    ] as const)
      await db.query("select unihub_save_source($1,$2,$3,$4,$5)", [
        ids[i],
        unit,
        admin,
        { ...data, name: `Nguồn ${i}` },
        "encrypted",
      ]);
    const primary = await db.query(
      "select id from unihub_sources where institution_id=$1 and is_primary",
      [dntu],
    );
    assert.equal((primary.rows[0] as any).id, ids[1]);
    assert.equal(
      (
        await db.query(
          "select id from unihub_sources where institution_id=$1 and is_primary",
          [epu],
        )
      ).rows.length,
      1,
    );
    await assert.rejects(
      () =>
        db.query("select unihub_save_source($1,$2,$3,$4,$5)", [
          ids[0],
          dntu,
          admin,
          data,
          "cipher",
        ]),
      /mismatch/,
    );
    assert.equal(
      (await db.query("select * from unihub_audit_log")).rows.length,
      3,
    );
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${viewer}',false)`,
    );
    await assert.rejects(
      () =>
        db.query("select unihub_save_source($1,$2,$3,$4,$5)", [
          ids[0],
          epu,
          viewer,
          data,
          "plaintext",
        ]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("host migration is repeatable and direct access cannot change connection permissions", async () => {
  const db = await fixtureDatabase();
  try {
    await db.exec(
      readFileSync("supabase/migrations/002_in_app_host_rules.sql", "utf8"),
    );
    await db.exec(`set role service_role`);
    await db.query(
      `insert into unihub_host_rules(institution_id,kind,hostname) values($1,'db','db.school.example')`,
      [epu],
    );
    const rules = await db.query(
      `select * from unihub_host_rules where institution_id=$1`,
      [dntu],
    );
    assert.equal(rules.rows.length, 0);
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${admin}',false)`,
    );
    await assert.rejects(
      () => db.query("select * from unihub_host_rules"),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query("update unihub_host_rules set allow_private=true"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("website session migration preserves sources and denies direct cookie reads", async () => {
  const db = await fixtureDatabase();
  try {
    await db.exec(
      readFileSync("supabase/migrations/003_website_sources.sql", "utf8"),
    );
    await db.query(
      `insert into unihub_sources(id,institution_id,name,kind) values('77777777-7777-4777-8777-777777777777',$1,'Web','website')`,
      [epu],
    );
    const first = await db.query<{ lease: string }>(
      "select unihub_website_lease($1,$2) as lease",
      ["77777777-7777-4777-8777-777777777777", epu],
    );
    assert.ok(first.rows[0].lease);
    const second = await db.query<{ lease: string | null }>(
      "select unihub_website_lease($1,$2) as lease",
      ["77777777-7777-4777-8777-777777777777", epu],
    );
    assert.equal(second.rows[0].lease, null);
    const cross = await db.query<{ lease: string | null }>(
      "select unihub_website_lease($1,$2) as lease",
      ["77777777-7777-4777-8777-777777777777", dntu],
    );
    assert.equal(cross.rows[0].lease, null);
    await db.exec("set role authenticated");
    await assert.rejects(
      () => db.query("select * from unihub_website_sessions"),
      /permission denied/,
    );
    await assert.rejects(
      () => db.query("update unihub_website_sessions set session_cipher=$$x$$"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
