import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
const admin = "11111111-1111-4111-8111-111111111111",
  viewer = "22222222-2222-4222-8222-222222222222",
  manager = "33333333-3333-4333-8333-333333333333";
const epu = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  dntu = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export async function fixtureDatabase() {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,service_role;grant execute on function auth.uid() to authenticated,service_role;`,
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/001_unihub_multi_institution.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/002_in_app_host_rules.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/003_website_sources.sql", "utf8"),
  );
  await db.query(
    `insert into auth.users(id,email) values($1,'admin@fixture.example'),($2,'viewer@fixture.example'),($3,'manager@fixture.example')`,
    [admin, viewer, manager],
  );
  await db.query(
    `update unihub_profiles set is_global_admin=true where id=$1`,
    [admin],
  );
  await db.query(
    `insert into unihub_institutions(id,slug,code,name) values($1,'epu','EPU','EPU fixture'),($2,'dntu','DNTU','DNTU fixture')`,
    [epu, dntu],
  );
  await db.query(
    `insert into unihub_memberships(institution_id,user_id,role,can_export) values($1,$2,'viewer',false),($1,$3,'unit_admin',true)`,
    [epu, viewer, manager],
  );
  return db;
}
