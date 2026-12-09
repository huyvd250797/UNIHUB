export const VERSION = "0.1.0";
export const SOURCE = "https://eoffice.epu.edu.vn";
export const SCREEN = "/QLSV/HSSV_DanhSachHoSoSinhVien";
export type Option = { value: string; label: string };
export type Student = {
  id: string;
  code: string;
  lastName: string;
  firstName: string;
  name: string;
  className: string;
  faculty: string;
  major: string;
  gender: string;
  birthDate: string;
};
export type Address = {
  permanentProvince: string;
  permanentDistrict: string;
  permanentWard: string;
  permanentAddress: string;
  contactAddress: string;
  temporaryAddress: string;
};
export type Detail = Student & { address: Address; readAt: string };
export type PageResult = {
  items: Student[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  fetchedAt: string;
  classId: string;
};
export type SessionInfo = {
  connected: boolean;
  username?: string;
  expiresAt?: string;
  mode: "live";
};
export type Proof = {
  id: string;
  state: "running" | "complete" | "incomplete" | "cancelled" | "failed";
  classId: string;
  classLabel: string;
  startedAt: string;
  endedAt?: string;
  expected: number | null;
  manualExpected: number | null;
  fetched: number;
  pages: number;
  detailsRead: number;
  detailTarget: number;
  addressPresent: number;
  addressMissing: number;
  duplicateCount: number;
  countMatches: boolean | null;
  manualCountMatches: boolean | null;
  message: string;
};
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function requiredText(value: unknown, field: string, max = 150): string {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new AppError("INVALID_INPUT", `${field} không hợp lệ.`);
  return value.trim();
}
export function positiveInt(
  value: unknown,
  fallback: number,
  max: number,
): number {
  if (value === undefined) return fallback;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  )
    throw new AppError(
      "INVALID_INPUT",
      `Giá trị phải là số nguyên từ 1 đến ${max}.`,
    );
  return value;
}
