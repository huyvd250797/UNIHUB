import { z } from "zod";
export const relativePath = z
  .string()
  .max(300)
  .refine(
    (v) =>
      !v ||
      (v.startsWith("/") &&
        !v.startsWith("//") &&
        !/[?#\\\s]/.test(v) &&
        !/%(?:2f|5c|2e)/i.test(v) &&
        !v.split("/").includes("..")),
    "Chỉ nhập đường dẫn nội bộ bắt đầu bằng /, không có domain, query hoặc ..",
  );
export const websiteFilterSchema = z
  .object({
    id: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
      .max(60),
    label: z.string().min(1).max(100),
    param: z
      .string()
      .regex(/^[A-Za-z_][A-Za-z0-9_.\[\]-]*$/)
      .max(100),
    control: z.string().max(100).default(""),
    optionsPath: relativePath.default(""),
    optionsItems: z.string().max(100).default(""),
    valueField: z.string().max(100).default("Value"),
    textField: z.string().max(100).default("Text"),
  })
  .strict();
export const websiteSchema = z
  .object({
    gridId: z
      .string()
      .regex(/^[A-Za-z_][A-Za-z0-9_-]*$|^$/)
      .max(100)
      .default(""),
    filterMode: z.enum(["auto", "manual"]).default("auto"),
    loginPath: relativePath
      .refine((v) => !!v, "Cần đường dẫn đăng nhập.")
      .default("/login.html"),
    screenPath: relativePath
      .refine((v) => !!v, "Cần đường dẫn màn hình.")
      .default("/QLSV/HSSV_DanhSachHoSoSinhVien"),
    screenEnabled: z.boolean().default(true),
    detailPath: relativePath.default(""),
    detailParam: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
      .default("code"),
    detailItemsPath: z.string().max(100).default(""),
    dataPath: relativePath.default(""),
    method: z.enum(["GET", "POST"]).default("POST"),
    encoding: z.enum(["form", "json"]).default("form"),
    itemsPath: z.string().max(100).default("Data"),
    totalPath: z.string().max(100).default("Total"),
    pageParam: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
      .default("page"),
    sizeParam: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]*$/)
      .default("pageSize"),
    filters: z
      .array(websiteFilterSchema)
      .max(
        128,
        "Màn hình có quá nhiều bộ lọc; cần cấu hình request cụ thể, không cắt bớt điều kiện.",
      )
      .default([]),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.pageParam === v.sizeParam)
      ctx.addIssue({
        code: "custom",
        message: "Tham số trang và kích thước trang phải khác nhau.",
      });
    for (const f of v.filters)
      if (
        [
          v.pageParam,
          v.sizeParam,
          "__RequestVerificationToken",
          "UserName",
          "Password",
        ].includes(f.param)
      )
        ctx.addIssue({
          code: "custom",
          message: "Tham số bộ lọc trùng trường hệ thống.",
        });
    for (const key of ["id", "param"] as const)
      if (new Set(v.filters.map((f) => f[key])).size !== v.filters.length)
        ctx.addIssue({
          code: "custom",
          path: ["filters"],
          message: "Mã và tham số bộ lọc không được trùng.",
        });
  });
export type WebsiteConfig = z.infer<typeof websiteSchema>;
export type WebsiteFilter = z.infer<typeof websiteFilterSchema>;
export type FilterDefinition = {
  id: string;
  label: string;
  options?: { value: string; label: string }[];
};
export const websiteQuerySchema = z
  .object({
    columns: z.array(z.string().max(150)).min(1).max(150).optional(),
    filters: z.record(z.string().max(60), z.string().max(500)).default({}),
    page: z.number().int().min(1).max(100000).default(1),
    pageSize: z.number().int().min(1).max(100).default(25),
  })
  .strict();
