import { AppError, type Address, type Student } from "../lib/contracts";
export function parsePager(text: string): {
  start: number;
  end: number;
  total: number;
} {
  if (/Không có dữ liệu|No items|No records/i.test(text))
    return { start: 0, end: 0, total: 0 };
  const match = text.match(
    /([\d.,\s]+)\s*-\s*([\d.,\s]+)\s+(?:của|of)\s+([\d.,\s]+)/i,
  );
  if (!match)
    throw new AppError(
      "SOURCE_CHANGED",
      "Không đọc được tổng số bản ghi. Dừng để tránh báo thiếu dữ liệu.",
      502,
    );
  const [start, end, total] = match
    .slice(1)
    .map((x) => Number(x.replace(/\D/g, "")));
  if (!Number.isSafeInteger(total) || start < 1 || end < start || total < end)
    throw new AppError(
      "SOURCE_CHANGED",
      "Thông tin phân trang của nguồn không hợp lệ.",
      502,
    );
  return { start, end, total };
}
export type RawRow = { id: string; fields: Record<string, string> };
export function mapStudent(row: RawRow): Student {
  const f = row.fields;
  const code = f["MSSV"] || f["Mã sinh viên"] || "";
  if (!row.id || !code)
    throw new AppError(
      "SOURCE_CHANGED",
      "Thiếu mã định danh sinh viên trong kết quả nguồn.",
      502,
    );
  const lastName = f["Họ đệm"] || "",
    firstName = f["Tên"] || "";
  return {
    id: row.id,
    code,
    lastName,
    firstName,
    name: [lastName, firstName].filter(Boolean).join(" "),
    className: f["Lớp"] || f["Mã lớp"] || "",
    faculty: f["Khoa"] || "",
    major: f["Ngành"] || "",
    gender: f["Giới tính"] || "",
    birthDate: f["Ngày sinh"] || "",
  };
}
export function mapAddress(fields: Record<string, string>): Address {
  const get = (...keys: string[]) =>
    keys.map((k) => fields[k]?.trim()).find(Boolean) || "";
  return {
    permanentProvince: get("HKTT Tỉnh", "HKTT Tỉnh:"),
    permanentDistrict: get("HKTT Huyện", "HKTT Huyện:"),
    permanentWard: get("HKTT Phường xã", "HKTT Phường xã:"),
    permanentAddress: get("Địa chỉ thường trú", "Địa chỉ thường trú:"),
    contactAddress: get("Địa chỉ liên lạc", "Địa chỉ liên lạc:"),
    temporaryAddress: get("Địa chỉ tạm trú", "Địa chỉ tạm trú:"),
  };
}
