import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePager } from "../worker/dom";
import { newProof, runProof } from "../worker/proof";
import {
  AppError,
  type PageResult,
  type Detail,
  type Student,
} from "../lib/contracts";
const s = (id: number): Student => ({
  id: String(id),
  code: "TEST" + id,
  name: "Mẫu",
  lastName: "",
  firstName: "Mẫu",
  className: "TEST",
  faculty: "",
  major: "",
  gender: "",
  birthDate: "",
});
const page = (ids: number[], p: number, total = 3): PageResult => ({
  items: ids.map(s),
  page: p,
  pageSize: 2,
  total,
  totalPages: Math.ceil(total / 2),
  classId: "1",
  fetchedAt: new Date().toISOString(),
});
const detail = async (id: string): Promise<Detail> => ({
  ...s(Number(id)),
  address: {
    permanentProvince: "Mẫu",
    permanentDistrict: "",
    permanentWard: "",
    permanentAddress: "",
    contactAddress: "",
    temporaryAddress: "",
  },
  readAt: new Date().toISOString(),
});
const session = () => ({
  cancel: false,
  run: <T>(fn: () => Promise<T>) => fn(),
});
test("parse tổng phân trang tiếng Việt, dấu phân cách và kết quả rỗng", () => {
  assert.deepEqual(parsePager("11 - 20 của 11.175"), {
    start: 11,
    end: 20,
    total: 11175,
  });
  assert.equal(parsePager("Không có dữ liệu để hiển thị").total, 0);
  assert.throws(() => parsePager("Loading..."), /Không đọc được/);
});
test("proof chỉ hoàn tất khi đủ mọi trang và đủ chi tiết", async () => {
  const p = newProof("1", "TEST", 3);
  await runProof(
    session(),
    {
      query: async (_, n) => (n === 1 ? page([1, 2], 1) : page([3], 2)),
      detail,
    },
    p,
    true,
  );
  assert.equal(p.state, "complete");
  assert.equal(p.detailsRead, 3);
  assert.equal(p.pages, 2);
  assert.equal(p.countMatches, true);
  assert.equal(p.manualCountMatches, true);
});
test("phát hiện sinh viên trùng giữa hai trang", async () => {
  const p = newProof("1", "TEST", null);
  await runProof(
    session(),
    {
      query: async (_, n) => (n === 1 ? page([1, 2], 1) : page([2], 2)),
      detail,
    },
    p,
    false,
  );
  assert.equal(p.state, "incomplete");
  assert.equal(p.duplicateCount, 1);
  assert.equal(p.countMatches, false);
});
test("không báo hoàn tất khi số lượng đối chiếu nhập tay lệch", async () => {
  const p = newProof("1", "TEST", 9);
  await runProof(
    session(),
    {
      query: async (_, n) => (n === 1 ? page([1, 2], 1) : page([3], 2)),
      detail,
    },
    p,
    false,
  );
  assert.equal(p.state, "incomplete");
  assert.equal(p.manualCountMatches, false);
});
test("tổng nguồn đổi giữa các trang phải dừng", async () => {
  const p = newProof("1", "TEST", null);
  await runProof(
    session(),
    {
      query: async (_, n) => (n === 1 ? page([1, 2], 1) : page([3], 2, 4)),
      detail,
    },
    p,
    false,
  );
  assert.equal(p.state, "failed");
  assert.match(p.message, /thay đổi/);
});
test("giới hạn bản ghi phải ghi chưa đầy đủ", async () => {
  const p = newProof("1", "TEST", null);
  await runProof(
    session(),
    {
      query: async (_, n) => (n === 1 ? page([1, 2], 1) : page([3], 2)),
      detail,
    },
    p,
    false,
    2,
  );
  assert.equal(p.state, "incomplete");
  assert.equal(p.fetched, 2);
});
test("hủy không báo thành công và có thời điểm kết thúc", async () => {
  const p = newProof("1", "TEST", null),
    state = session();
  state.cancel = true;
  await runProof(
    state,
    { query: async () => page([1, 2], 1), detail },
    p,
    false,
  );
  assert.equal(p.state, "cancelled");
  assert.ok(p.endedAt);
});
test("lỗi chi tiết không được tính thành địa chỉ rỗng", async () => {
  const p = newProof("1", "TEST", null);
  await runProof(
    session(),
    {
      query: async () => page([1, 2], 1),
      detail: async () => {
        throw new AppError("DETAIL_TIMEOUT", "Lỗi chi tiết");
      },
    },
    p,
    true,
  );
  assert.equal(p.state, "failed");
  assert.equal(p.addressMissing, 0);
  assert.equal(p.detailsRead, 0);
});
