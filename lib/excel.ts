import type { Cell, CellValue } from "exceljs";
import {
  type Student,
  type ColumnKey,
  type SheetData,
  cellValue,
  labelFor,
  fields,
} from "./student";
const MAX_ROWS = 20000;
const MAX_COLUMNS = 150;
export async function readWorkbook(buffer: ArrayBuffer): Promise<SheetData[]> {
  if (buffer.byteLength > 10 * 1024 * 1024)
    throw new Error("File vượt quá 10 MB. Hãy chia nhỏ trước khi nhập.");
  const ExcelJS = (await import("exceljs/dist/exceljs.min.js")).default;
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new Error(
      "Không đọc được file. Hãy dùng Excel .xlsx hợp lệ, không đặt mật khẩu.",
    );
  }
  const sheets: SheetData[] = [];
  for (const ws of workbook.worksheets) {
    if (ws.state === "veryHidden" || ws.state === "hidden") continue;
    if (ws.rowCount > MAX_ROWS + 1)
      throw new Error(
        `Sheet ${ws.name} vượt quá ${MAX_ROWS.toLocaleString("vi-VN")} dòng. Hãy chia nhỏ file.`,
      );
    if (ws.columnCount > MAX_COLUMNS)
      throw new Error(`Sheet ${ws.name} vượt quá ${MAX_COLUMNS} cột.`);
    if (!ws.actualRowCount) continue;
    const headers: string[] = [];
    const row = ws.getRow(1);
    for (let j = 1; j <= ws.columnCount; j++)
      headers.push(readCell(row.getCell(j)).trim());
    while (headers.length && !headers.at(-1)) headers.pop();
    if (!headers.length) continue;
    const duplicates = new Set<string>();
    const known = new Set<string>();
    headers.forEach((h, j) => {
      if (!h) headers[j] = `Cột ${j + 1}`;
      const k = headers[j].normalize("NFC").toLowerCase();
      if (known.has(k)) duplicates.add(headers[j]);
      known.add(k);
    });
    if (duplicates.size)
      throw new Error(
        `Sheet ${ws.name}: tiêu đề cột bị trùng (${[...duplicates].join(", ")}). Hãy đổi tên cột trong file gốc.`,
      );
    const rows: string[][] = [];
    const rowNumbers: number[] = [];
    for (let i = 2; i <= ws.rowCount; i++) {
      const values = headers.map((_, j) =>
        readCell(ws.getRow(i).getCell(j + 1)),
      );
      if (values.some((v) => v.trim())) {
        rows.push(values);
        rowNumbers.push(i);
      }
    }
    if (rows.length) sheets.push({ name: ws.name, headers, rows, rowNumbers });
  }
  if (!sheets.length)
    throw new Error(
      "Không có dữ liệu. Dòng đầu tiên phải là tiêu đề cột, dữ liệu bắt đầu từ dòng 2.",
    );
  return sheets;
}
function readCell(cell: Cell): string {
  const value: CellValue = cell.value;
  if (value === null || value === undefined) return "";
  if (value instanceof Date)
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "UTC",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(value);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((v) => v.text).join("");
    if ("formula" in value || "sharedFormula" in value) {
      if (value.result === undefined)
        throw new Error(
          `Ô ${cell.address} chứa công thức chưa có kết quả. Hãy lưu lại file bằng Excel hoặc dán giá trị trước khi nhập.`,
        );
      return String(value.result);
    }
    if ("error" in value)
      throw new Error(
        `Ô ${cell.address} chứa lỗi Excel. Hãy sửa trong file gốc.`,
      );
    if ("text" in value) return String(value.text);
  }
  return cell.text || String(value);
}
export async function createStudentWorkbook(
  rows: Student[],
  columns: ColumnKey[],
) {
  if (!columns.length) throw new Error("Chọn ít nhất một cột để xuất.");
  if (rows.length > MAX_ROWS)
    throw new Error("Bản đầu hỗ trợ tối đa 20.000 sinh viên mỗi lần xuất.");
  const ExcelJS = (await import("exceljs/dist/exceljs.min.js")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "UNIHUB";
  const ws = wb.addWorksheet("Sinh vien", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  ws.columns = columns.map((k) => ({
    header: labelFor(k),
    key: k,
    width: k === "address" ? 42 : k === "fullName" || k === "email" ? 27 : 22,
  }));
  rows.forEach((s) => {
    const r = ws.addRow(columns.map((k) => cellValue(s, k)));
    r.eachCell((c) => {
      c.numFmt = "@";
      c.alignment = { vertical: "middle", wrapText: true };
    });
    r.height = 28;
  });
  const header = ws.getRow(1);
  header.height = 30;
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF2457E7" },
    };
    c.alignment = { vertical: "middle" };
  });
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: columns.length },
  };
  return wb.xlsx.writeBuffer();
}
export function downloadBuffer(
  buffer: ArrayBuffer | Uint8Array | Buffer,
  fileName: string,
) {
  const bytes = new Uint8Array(
    buffer instanceof ArrayBuffer ? buffer : new Uint8Array(buffer),
  );
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function downloadTemplate() {
  const s: Student = {
    ...Object.fromEntries(fields.map((f) => [f.key, ""])),
    extra: {},
    code: "00123456",
    fullName: "Nguyễn Minh An",
    className: "CNTT26A1",
    province: "Hà Nội",
    ward: "Phường Cầu Giấy",
    address: "Số 18, ngõ 56",
    addressType: "Thường trú",
    faculty: "Công nghệ thông tin",
    course: "2026",
    status: "Đang học",
  } as Student;
  downloadBuffer(
    await createStudentWorkbook(
      [s],
      fields.map((f) => f.key),
    ),
    "UNIHUB-Mau-Nhap-Sinh-Vien.xlsx",
  );
}
