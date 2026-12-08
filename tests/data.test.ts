import test from "node:test";
import assert from "node:assert/strict";
import {
  autoMap,
  validateImport,
  blankFilters,
  filterStudents,
  groupStudents,
  defaultColumns,
} from "../lib/student";
import { createStudentWorkbook, readWorkbook } from "../lib/excel";
import { makeDemo } from "../lib/demo";
test("canonical Khoa and Khóa are mapped independently even when only Khóa is present", () => {
  assert.deepEqual(autoMap(["Khóa", "Khoa"]), { course: 0, faculty: 1 });
  assert.deepEqual(autoMap(["Khóa"]), { course: 0 });
});
test("Vietnamese search ignores accents and combines filters without changing source", () => {
  const rows = makeDemo();
  const result = filterStudents(rows, {
    ...blankFilters,
    query: "nguyen minh an",
    course: "2026",
  });
  assert.ok(result.length > 0);
  assert.ok(
    result.every((s) => s.fullName === "Nguyễn Minh An" && s.course === "2026"),
  );
  assert.equal(rows.length, 96);
});
test("split names and leading zero IDs are preserved; unmapped columns survive", () => {
  const sheet = {
    name: "Test",
    headers: ["Mã sinh viên", "Họ đệm", "Tên", "Lớp", "Ghi chú"],
    rows: [["001234", "Nguyễn Minh", "An", "A1", "Bổ sung"]],
  };
  const result = validateImport(sheet, autoMap(sheet.headers));
  assert.deepEqual(result.errors, []);
  assert.equal(result.students[0].fullName, "Nguyễn Minh An");
  assert.equal(result.students[0].code, "001234");
  assert.equal(result.students[0].extra["Ghi chú"], "Bổ sung");
  assert.equal(result.students[0].addressType, "");
});
test("duplicate codes, absent names and duplicate mapping reject the entire import", () => {
  const sheet = {
    name: "Test",
    headers: ["MSSV", "Họ tên"],
    rows: [
      ["01", "An"],
      ["01", "Bình"],
      ["02", ""],
    ],
  };
  const result = validateImport(sheet, autoMap(sheet.headers));
  assert.equal(result.students.length, 0);
  assert.equal(result.errors.length, 2);
  assert.ok(
    validateImport(sheet, { code: 0, fullName: 0 }).errors.some((e) =>
      e.includes("nhiều trường"),
    ),
  );
});
test("missing data filter and group totals agree with filtered data", () => {
  const rows = filterStudents(makeDemo(), {
    ...blankFilters,
    missing: "address",
  });
  assert.ok(rows.length > 0);
  assert.ok(rows.every((s) => !s.address));
  assert.equal(
    groupStudents(rows, "faculty").reduce((n, v) => n + v.value, 0),
    rows.length,
  );
});
test("xlsx export includes ALL rows beyond pagination, preserves zeros, formula text and extended values", async () => {
  const rows = makeDemo();
  rows[0].code = "000123";
  rows[0].fullName = "=1+1";
  rows[0].extra["Ghi chú"] = "Thông tin mở rộng";
  const buffer = await createStudentWorkbook(rows, [
    ...defaultColumns,
    "extra:Ghi chú",
  ]);
  const sheets = await readWorkbook(new Uint8Array(buffer).buffer);
  assert.equal(sheets[0].rows.length, 96);
  assert.equal(sheets[0].rows[0][0], "000123");
  assert.equal(sheets[0].rows[0][1], "=1+1");
  assert.equal(sheets[0].rows[0][6], "Thông tin mở rộng");
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  assert.equal(wb.worksheets[0].getCell("B2").type, ExcelJS.ValueType.String);
});
test("reader rejects duplicate headers, limits and formulas without cached results", async () => {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Test");
  ws.addRow(["MSSV", "MSSV"]);
  ws.addRow(["01", "An"]);
  await assert.rejects(() => readWorkbookBuffer(wb), /trùng/);
  ws.getCell("B1").value = "Họ tên";
  ws.getCell("B2").value = { formula: "1+1" };
  await assert.rejects(() => readWorkbookBuffer(wb), /công thức/);
  await assert.rejects(
    () => readWorkbook(new ArrayBuffer(10 * 1024 * 1024 + 1)),
    /10 MB/,
  );
});
async function readWorkbookBuffer(wb: import("exceljs").Workbook) {
  return readWorkbook(new Uint8Array(await wb.xlsx.writeBuffer()).buffer);
}
