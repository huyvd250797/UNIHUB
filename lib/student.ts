export const fields = [
  { key: "code", label: "Mã sinh viên" },
  { key: "fullName", label: "Họ tên" },
  { key: "lastName", label: "Họ đệm" },
  { key: "firstName", label: "Tên" },
  { key: "className", label: "Lớp" },
  { key: "province", label: "Tỉnh / Thành phố" },
  { key: "ward", label: "Xã / Phường" },
  { key: "address", label: "Địa chỉ chi tiết" },
  { key: "faculty", label: "Khoa" },
  { key: "course", label: "Khóa" },
  { key: "status", label: "Trạng thái" },
  { key: "birthDate", label: "Ngày sinh" },
  { key: "gender", label: "Giới tính" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Điện thoại" },
  { key: "addressType", label: "Loại địa chỉ" },
] as const;
export type FieldKey = (typeof fields)[number]["key"];
export type Student = Record<FieldKey, string> & {
  extra: Record<string, string>;
};
export type ColumnKey = FieldKey | `extra:${string}`;
export const defaultColumns: ColumnKey[] = [
  "code",
  "fullName",
  "className",
  "province",
  "ward",
  "address",
];
export const labelFor = (key: ColumnKey) =>
  key.startsWith("extra:")
    ? key.slice(6)
    : fields.find((f) => f.key === key)?.label || key;
export const cellValue = (s: Student, key: ColumnKey): string =>
  key.startsWith("extra:") ? s.extra[key.slice(6)] || "" : s[key as FieldKey];
export function emptyStudent(): Student {
  return {
    ...Object.fromEntries(fields.map((f) => [f.key, ""])),
    extra: {},
  } as Student;
}
export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
export type Filters = {
  query: string;
  faculty: string;
  course: string;
  className: string;
  province: string;
  ward: string;
  status: string;
  addressType: string;
  missing: string;
};
export const blankFilters: Filters = {
  query: "",
  faculty: "",
  course: "",
  className: "",
  province: "",
  ward: "",
  status: "",
  addressType: "",
  missing: "",
};
export function filterStudents(rows: Student[], f: Filters) {
  const tokens = fold(f.query).split(/\s+/).filter(Boolean);
  return rows.filter((s) => {
    const haystack = fold(`${s.code} ${s.fullName} ${s.className} ${s.email}`);
    if (!tokens.every((t) => haystack.includes(t))) return false;
    for (const key of [
      "faculty",
      "course",
      "className",
      "province",
      "ward",
      "status",
      "addressType",
    ] as const)
      if (f[key] && s[key] !== f[key]) return false;
    if (f.missing === "address" && s.address.trim()) return false;
    if (f.missing === "email" && s.email.trim()) return false;
    return true;
  });
}
export function sortStudents(
  rows: Student[],
  key: ColumnKey,
  direction: "asc" | "desc",
) {
  return [...rows].sort(
    (a, b) =>
      cellValue(a, key).localeCompare(cellValue(b, key), "vi", {
        numeric: true,
      }) * (direction === "asc" ? 1 : -1),
  );
}
export function groupStudents(rows: Student[], key: FieldKey) {
  const counts = new Map<string, number>();
  rows.forEach((s) =>
    counts.set(
      s[key] || "Chưa cập nhật",
      (counts.get(s[key] || "Chưa cập nhật") || 0) + 1,
    ),
  );
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "vi"));
}
export function allColumns(rows: Student[]): ColumnKey[] {
  return [
    ...fields.map((f) => f.key),
    ...[...new Set(rows.flatMap((s) => Object.keys(s.extra)))].map(
      (k) => `extra:${k}` as ColumnKey,
    ),
  ];
}
export const uniqueValues = (rows: Student[], key: FieldKey) =>
  [...new Set(rows.map((s) => s[key]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "vi", { numeric: true }),
  );

export type SheetData = {
  name: string;
  headers: string[];
  rows: string[][];
  rowNumbers?: number[];
};
export type Mapping = Partial<Record<FieldKey, number>>;
const aliases: Record<FieldKey, string[]> = {
  code: ["ma sinh vien", "mssv", "masv", "student id", "student code", "code"],
  fullName: ["ho ten", "ho va ten", "fullname", "full name"],
  lastName: ["ho dem", "ho lot", "last name"],
  firstName: ["ten", "first name"],
  className: ["lop", "ten lop", "lop sinh hoat", "class"],
  province: ["tinh", "tinh thanh", "tinh thanh pho", "province"],
  ward: ["xa", "phuong", "xa phuong", "ward"],
  address: ["dia chi", "dia chi chi tiet", "address"],
  faculty: ["khoa", "ten khoa", "faculty"],
  course: ["khoa hoc", "nien khoa", "khoa tuyen sinh", "course"],
  status: ["trang thai", "tinh trang hoc tap", "status"],
  birthDate: ["ngay sinh", "birth date", "dob"],
  gender: ["gioi tinh", "gender"],
  email: ["email", "thu dien tu"],
  phone: ["dien thoai", "so dien thoai", "sdt", "phone"],
  addressType: ["loai dia chi", "address type"],
};
export function autoMap(headers: string[]): Mapping {
  const map: Mapping = {};
  const used = new Set<number>();
  // Match accented canonical labels first: Khoa and Khóa are different fields.
  for (const f of fields) {
    const index = headers.findIndex(
      (h, i) =>
        !used.has(i) &&
        h.trim().normalize("NFC").toLocaleLowerCase("vi") ===
          f.label.toLocaleLowerCase("vi"),
    );
    if (index >= 0) {
      map[f.key] = index;
      used.add(index);
    }
  }
  for (const f of fields) {
    if (map[f.key] !== undefined) continue;
    const i = headers.findIndex(
      (h, index) =>
        !used.has(index) &&
        aliases[f.key].includes(
          fold(h)
            .replace(/[_/.-]+/g, " ")
            .replace(/\s+/g, " "),
        ),
    );
    if (i >= 0) {
      map[f.key] = i;
      used.add(i);
    }
  }
  return map;
}
export function validateImport(
  sheet: SheetData,
  map: Mapping,
): { students: Student[]; errors: string[] } {
  const errors: string[] = [];
  if (map.code === undefined) errors.push("Chọn cột Mã sinh viên.");
  if (
    map.fullName === undefined &&
    (map.lastName === undefined || map.firstName === undefined)
  )
    errors.push("Chọn Họ tên hoặc cả Họ đệm và Tên.");
  const indices = Object.values(map).filter(
    (v): v is number => v !== undefined,
  );
  if (new Set(indices).size !== indices.length)
    errors.push("Một cột nguồn không được ánh xạ vào nhiều trường.");
  if (indices.some((i) => i < 0 || i >= sheet.headers.length))
    errors.push("Ánh xạ cột không hợp lệ.");
  if (!sheet.rows.length) errors.push("Sheet không có dòng dữ liệu.");
  if (errors.length) return { students: [], errors };
  const seen = new Set<string>();
  const students: Student[] = [];
  const used = new Set(indices);
  sheet.rows.forEach((row, i) => {
    const s = emptyStudent();
    for (const f of fields) {
      const idx = map[f.key];
      s[f.key] = idx === undefined ? "" : (row[idx] || "").trim();
    }
    if (!s.fullName)
      s.fullName = [s.lastName, s.firstName].filter(Boolean).join(" ");
    const n = sheet.rowNumbers?.[i] ?? i + 2;
    if (!s.code) errors.push(`Dòng ${n}: thiếu mã sinh viên.`);
    else if (seen.has(fold(s.code)))
      errors.push(`Dòng ${n}: mã sinh viên ${s.code} bị trùng.`);
    if (!s.fullName) errors.push(`Dòng ${n}: thiếu họ tên.`);
    if (s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email))
      errors.push(`Dòng ${n}: email không hợp lệ.`);
    seen.add(fold(s.code));
    sheet.headers.forEach((h, j) => {
      if (!used.has(j)) s.extra[h] = (row[j] || "").trim();
    });
    students.push(s);
  });
  return { students: errors.length ? [] : students, errors };
}
