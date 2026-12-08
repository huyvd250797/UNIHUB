import test from "node:test";
import assert from "node:assert/strict";
import { inspectScreen } from "../lib/server/screen-discovery";
import { websiteSchema } from "../lib/website";
function controls(count: number, prefix = "c") {
  return Array.from(
    { length: count },
    (_, i) =>
      `<label for="${prefix}${i}">Field ${i}</label><input id="${prefix}${i}">`,
  ).join("");
}
function initializer(id: string, data: string, url = "/students") {
  return `$("#${id}").kendoGrid({dataSource:{transport:{read:{url:"${url}",type:"POST",data:${data}}}},columns:[{field:"MaSV",title:"Mã sinh viên"},{field:"HoTen",title:"Họ tên"}]});`;
}
const config = () => websiteSchema.parse({});
test("regression: 45 unrelated popup controls never become student filters", () => {
  const html = `<div id="students"></div>${controls(2)}${controls(45, "popup")}<script>function popup(){return {${Array.from({ length: 45 }, (_, i) => `p${i}:$("#popup${i}").val()`).join(",")}};}function studentFilter(){return {faculty:$("#c0").val(),query:$("#c1").val()};}${initializer("students", "studentFilter")}</script>`;
  const result = inspectScreen(html, config());
  assert.deepEqual(result.issues, []);
  assert.deepEqual(
    result.profile.filters.map((f) => f.id),
    ["faculty", "query"],
  );
  assert.equal(result.mapping.code, "MaSV");
});
test("legitimate screens with 32 bound filters remain complete beyond the old 20 limit", () => {
  const html = `<div id="students"></div>${controls(32)}<script>${initializer("students", `function(){return {${Array.from({ length: 32 }, (_, i) => `f${i}:$("#c${i}").val()`).join(",")}};}`)}</script>`;
  const result = inspectScreen(html, config());
  assert.deepEqual(result.issues, []);
  assert.equal(result.profile.filters.length, 32);
  assert.equal(result.profile.filters[31].id, "f31");
});
test("multiple grids require an explicit target and column mapping stays with the selected grid", () => {
  const html = `<div id="a"></div><div id="b"></div>${controls(2)}<script>function fa(){return {one:$("#c0").val()};}function fb(){return {two:$("#c1").val()};}${initializer("a", "fa", "/a")}${initializer("b", "fb", "/b")}</script>`;
  assert.match(inspectScreen(html, config()).issues.join(" "), /nhiều bảng/);
  const result = inspectScreen(html, websiteSchema.parse({ gridId: "b" }));
  assert.deepEqual(result.issues, []);
  assert.equal(result.profile.dataPath, "/b");
  assert.deepEqual(
    result.profile.filters.map((f) => f.id),
    ["two"],
  );
});
test("only a bound data function is resolved, including across inline scripts and lexical scopes", () => {
  const html = `<div id="grid"></div>${controls(2)}<script>function bound(){return {q:$("#c0").val()};}function other(){return {noise:$("#c1").val()};}</script><script>${initializer("grid", "bound")}</script>`;
  assert.deepEqual(
    inspectScreen(html, config()).profile.filters.map((f) => f.id),
    ["q"],
  );
  const nested = `<div id="grid"></div>${controls(2)}<script>function bound(){return {noise:$("#c1").val()};}(function(){function bound(){return {q:$("#c0").val()};}${initializer("grid", "bound")}})();</script>`;
  assert.deepEqual(
    inspectScreen(nested, config()).profile.filters.map((f) => f.id),
    ["q"],
  );
});
test("dynamic, hidden, conflicting and excessive mappings return actionable issues without truncating", () => {
  const dynamic = `<div id="grid"></div><script>${initializer("grid", "function(){return custom();}")}</script>`;
  assert.ok(inspectScreen(dynamic, config()).issues.length);
  const conflict = `<div id="grid"></div>${controls(2)}<script>${initializer("grid", 'function(){return {q:$("#c0").val(),q:$("#c1").val()};}')}</script>`;
  assert.match(
    inspectScreen(conflict, config()).issues.join(" "),
    /nhiều control/,
  );
  const huge = `<div id="grid"></div>${controls(129)}<script>${initializer("grid", `function(){return {${Array.from({ length: 129 }, (_, i) => `f${i}:$("#c${i}").val()`).join(",")}};}`)}</script>`;
  const result = inspectScreen(huge, config());
  assert.equal(result.profile.filters.length, 129);
  assert.match(result.issues.join(" "), /129.*128/);
});
test("manual profiles are preserved and a script is never executed during inspection", () => {
  (globalThis as any).unihubExecuted = false;
  const html = `<script>globalThis.unihubExecuted=true;throw new Error('do not execute');</script>`;
  const manual = websiteSchema.parse({
    dataPath: "/read",
    filterMode: "manual",
    filters: [{ id: "q", label: "Query", param: "query" }],
  });
  const result = inspectScreen(html, manual);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.profile.filters, manual.filters);
  assert.equal((globalThis as any).unihubExecuted, false);
});

test("a unique student grid is selected by canonical columns and its schema/read method stay scoped", () => {
  const html = `<div id="students"></div><div id="logs"></div><script>$("#logs").kendoGrid({dataSource:{transport:{read:{url:"/logs"}}},columns:[{field:"Name",title:"Log"}]});$("#students").kendoGrid({dataSource:{transport:{read:{type:"GET",url:"/read"}},schema:{data:"items",total:"count"}},columns:[{field:"MaSV",title:"Mã sinh viên"},{field:"HoTen",title:"Họ tên"}]});</script>`;
  const result = inspectScreen(html, config());
  assert.deepEqual(result.issues, []);
  assert.equal(result.gridId, "students");
  assert.equal(result.profile.itemsPath, "items");
  assert.equal(result.profile.totalPath, "count");
  assert.equal(result.profile.method, "GET");
});
