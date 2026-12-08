import { emptyStudent, type Student } from "./student";
const names = [
  "Nguyễn Minh An",
  "Trần Ngọc Linh",
  "Lê Hoàng Nam",
  "Phạm Thu Hà",
  "Vũ Đức Anh",
  "Đỗ Mai Chi",
  "Hoàng Tuấn Kiệt",
  "Bùi Khánh Vy",
  "Đặng Gia Huy",
  "Phan Bảo Ngọc",
  "Võ Minh Khang",
  "Dương Thảo My",
];
const places = [
  ["Hà Nội", "Phường Cầu Giấy", "Số 18, ngõ 56"],
  ["Đồng Nai", "Phường Long Bình", "Số 42, đường số 3"],
  ["Hải Phòng", "Phường Lê Chân", "Số 26, ngõ 8"],
  ["Đà Nẵng", "Phường Hải Châu", "Số 15, đường số 2"],
  ["Bắc Ninh", "Phường Kinh Bắc", "Khu phố 3"],
  ["Hưng Yên", "Xã Văn Giang", "Thôn 2"],
];
export function makeDemo(): Student[] {
  return Array.from({ length: 96 }, (_, i) => {
    const name = names[i % names.length];
    const p = places[i % places.length];
    const faculty = [
      "Công nghệ thông tin",
      "Kỹ thuật điện",
      "Kinh tế & quản lý",
    ][Math.floor(i / 4) % 3];
    return {
      ...emptyStudent(),
      code: `26${String(10001 + i).padStart(6, "0")}`,
      fullName: name,
      lastName: name.slice(0, name.lastIndexOf(" ")),
      firstName: name.slice(name.lastIndexOf(" ") + 1),
      className: `${["CNTT", "KTĐ", "KTQL"][Math.floor(i / 4) % 3]}26A${(i % 4) + 1}`,
      faculty,
      course: i % 5 === 0 ? "2025" : "2026",
      province: p[0],
      ward: p[1],
      address: i % 13 === 0 ? "" : p[2],
      addressType: "Thường trú",
      status: i % 17 === 0 ? "Tạm nghỉ" : "Đang học",
      gender: i % 2 === 0 ? "Nam" : "Nữ",
      birthDate: `${String((i % 27) + 1).padStart(2, "0")}/08/2008`,
      email: i % 11 === 0 ? "" : `sinhvien${i + 1}@example.com`,
      phone: "",
      extra: {},
    };
  });
}
