import { z } from "zod";
import { websiteSchema } from "./website";
export const RELEASE = "Website Sources & eOffice Student Connector";
export type Institution = {
  id: string;
  slug: string;
  code: string;
  name: string;
  color: string;
  logo_url: string;
  active: boolean;
  student_module: boolean;
  role: "global_admin" | "unit_admin" | "viewer";
  can_export: boolean;
  source_name?: string;
  connection_status?: string;
  demo?: boolean;
};
export type PortalContext = {
  mode: "setup" | "live";
  demoEnabled: boolean;
  user: null | {
    id: string;
    email: string;
    name: string;
    global_admin: boolean;
  };
  institutions: Institution[];
  missing?: string[];
};
export const demoInstitutions: Institution[] = [
  {
    id: "demo-epu",
    slug: "demo-epu",
    code: "EPU",
    name: "Đại học Điện lực",
    color: "#2457e7",
    logo_url: "",
    active: true,
    student_module: true,
    role: "global_admin",
    can_export: true,
    demo: true,
    connection_status: "Minh họa",
  },
  {
    id: "demo-dntu",
    slug: "demo-dntu",
    code: "DNTU",
    name: "DNTU · Đơn vị minh họa",
    color: "#0d9d8c",
    logo_url: "",
    active: true,
    student_module: true,
    role: "global_admin",
    can_export: true,
    demo: true,
    connection_status: "Minh họa",
  },
];
const identifier = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(
    /^[A-Za-z_][A-Za-z0-9_]*$/,
    "Chỉ dùng tên cột/view gồm chữ, số và dấu gạch dưới.",
  );
export const institutionSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .regex(/^[a-z][a-z0-9-]*$/)
      .refine(
        (v) =>
          ![
            "api",
            "admin",
            "auth",
            "login",
            "forgot-password",
            "reset-password",
            "sources",
            "students",
            "_next",
          ].includes(v) && !v.startsWith("demo-"),
        "Mã đường dẫn này đã được dành riêng.",
      ),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(150),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    logo_url: z.union([
      z.literal(""),
      z
        .url()
        .max(500)
        .refine((v) => v.startsWith("https://"), "Logo phải dùng HTTPS."),
    ]),
    active: z.boolean(),
    student_module: z.boolean(),
  })
  .strict();
export const sourceConfigSchema = z
  .object({
    website: websiteSchema.default(() => websiteSchema.parse({})),
    baseUrl: z.string().max(500).default(""),
    endpoint: z.string().max(300).default("/students"),
    itemsPath: z.string().max(100).default("data"),
    totalPath: z.string().max(100).default("total"),
    pagination: z.enum(["none", "page", "offset"]).default("page"),
    pageParam: identifier.default("page"),
    limitParam: identifier.default("limit"),
    firstPage: z.number().int().min(0).max(1).default(1),
    pageSize: z.number().int().min(1).max(1000).default(500),
    authType: z.enum(["none", "bearer", "api-key", "basic"]).default("none"),
    apiKeyHeader: z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_-]*$/)
      .default("X-API-Key"),
    host: z.string().trim().max(253).default(""),
    port: z.number().int().min(1).max(65535).default(5432),
    database: z.string().max(100).default(""),
    schema: identifier.default("public"),
    view: identifier.default("student_report"),
    tls: z.boolean().default(true),
    mapping: z
      .record(z.string(), z.string().trim().min(1).max(100))
      .default({}),
    extraColumns: z
      .array(z.string().trim().min(1).max(100))
      .max(100)
      .default([]),
  })
  .strict();
export type SourceConfig = z.infer<typeof sourceConfigSchema>;
export const sourceSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    kind: z.enum(["website", "api", "postgres", "mssql", "mysql"]),
    enabled: z.boolean(),
    is_primary: z.boolean(),
    config: sourceConfigSchema,
    secret: z
      .object({
        token: z.string().max(4000).optional(),
        username: z.string().max(200).optional(),
        password: z.string().max(2000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.kind === "api" || data.kind === "website") {
      if (
        data.kind === "website" &&
        (!data.config.baseUrl ||
          (() => {
            try {
              return new URL(data.config.baseUrl).pathname !== "/";
            } catch {
              return true;
            }
          })())
      )
        ctx.addIssue({
          code: "custom",
          path: ["config", "baseUrl"],
          message:
            "Website cần địa chỉ gốc hợp lệ, không gồm đường dẫn màn hình.",
        });
      if (data.config.baseUrl) {
        try {
          const url = new URL(data.config.baseUrl);
          if (
            !["https:", "http:"].includes(url.protocol) ||
            url.username ||
            url.password ||
            url.search ||
            url.hash
          )
            ctx.addIssue({
              code: "custom",
              path: ["config", "baseUrl"],
              message:
                "Base URL không chứa tài khoản, mật khẩu, query hoặc fragment. Dùng trường xác thực riêng.",
            });
        } catch {
          ctx.addIssue({
            code: "custom",
            path: ["config", "baseUrl"],
            message: "Base URL không hợp lệ.",
          });
        }
      }
      if (
        !data.config.endpoint.startsWith("/") ||
        data.config.endpoint.startsWith("//") ||
        /[?#]/.test(data.config.endpoint)
      )
        ctx.addIssue({
          code: "custom",
          path: ["config", "endpoint"],
          message:
            "Endpoint chỉ là đường dẫn bắt đầu bằng /, không có URL hoặc query string.",
        });
    } else if (/[\s/@?#]/.test(data.config.host))
      ctx.addIssue({
        code: "custom",
        path: ["config", "host"],
        message: "Host không chứa URL, đường dẫn hoặc thông tin xác thực.",
      });
  });
export type SourceInput = z.infer<typeof sourceSchema>;
export type SourcePublic = {
  id: string;
  institution_id: string;
  name: string;
  kind: SourceInput["kind"];
  enabled: boolean;
  is_primary: boolean;
  config: SourceConfig;
  has_secret: boolean;
  last_status: string;
  last_checked_at: string | null;
  last_error: string | null;
};
export function defaultSource(): SourceInput {
  return {
    name: "Nguồn sinh viên",
    kind: "api",
    enabled: true,
    is_primary: false,
    config: sourceConfigSchema.parse({
      mapping: {
        code: "student_code",
        fullName: "full_name",
        className: "class_name",
        faculty: "faculty",
        course: "course",
        province: "province",
        ward: "ward",
        address: "address",
        status: "status",
      },
    }),
    secret: {},
  };
}
