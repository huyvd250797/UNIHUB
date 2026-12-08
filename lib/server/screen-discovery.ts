import { parse } from "acorn";
import { fullAncestor } from "acorn-walk";
import { load } from "cheerio";
import {
  websiteSchema,
  type WebsiteConfig,
  type WebsiteFilter,
} from "../website";
export const MAX_SCREEN_FILTERS = 128;
type Node = any;
type Grid = {
  id: string;
  config: Node;
  read: Node;
  url: string;
  transport: Node;
};
export type ScreenInspection = {
  profile: WebsiteConfig;
  mapping: Record<string, string>;
  issues: string[];
  gridId: string;
  filterOrigin: "manual" | "bound" | "unknown";
};
const name = (n: Node) =>
  n?.type === "Identifier"
    ? n.name
    : n?.type === "Literal"
      ? String(n.value)
      : "";
const prop = (n: Node, key: string) =>
  n?.type === "ObjectExpression"
    ? n.properties.find(
        (p: Node) =>
          p.type === "Property" && !p.computed && name(p.key) === key,
      )?.value
    : undefined;
const literal = (n: Node) =>
  n?.type === "Literal" && typeof n.value === "string" ? n.value : undefined;
const functionNode = (n: Node) =>
  [
    "FunctionDeclaration",
    "FunctionExpression",
    "ArrowFunctionExpression",
  ].includes(n?.type);
const scope = (n: Node) =>
  n?.type === "Program" || n?.type === "BlockStatement" || functionNode(n);
function mapColumns(columns: Node) {
  const aliases: Record<string, string> = {
    masinhvien: "code",
    masv: "code",
    mssv: "code",
    hoten: "fullName",
    hovaten: "fullName",
    hodem: "lastName",
    ten: "firstName",
    lop: "className",
    tenlop: "className",
    tinh: "province",
    tinhthanh: "province",
    tinhthanhpho: "province",
    xaphuong: "ward",
    phuongxa: "ward",
    diachi: "address",
    diachichitiet: "address",
  };
  const fold = (s: string) =>
    load(s)
      .text()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const result: Record<string, string> = {};
  const visit = (arr: Node, depth = 0) => {
    if (depth > 8 || arr?.type !== "ArrayExpression") return;
    for (const col of arr.elements) {
      const field = literal(prop(col, "field")),
        title = literal(prop(col, "title"));
      if (field && /^[A-Za-z_][A-Za-z0-9_.]*$/.test(field)) {
        const key = aliases[fold(title || "")] || aliases[fold(field)];
        if (key) {
          if (result[key] && result[key] !== field) result[key] = "";
          else result[key] = field;
        }
      }
      visit(prop(col, "columns"), depth + 1);
    }
  };
  visit(columns);
  return Object.fromEntries(Object.entries(result).filter(([, v]) => v));
}
export function inspectScreen(
  html: string,
  configured: WebsiteConfig,
): ScreenInspection {
  const $ = load(html),
    ancestors = new WeakMap<object, Node[]>(),
    bindings: { id: string; value: Node; owner: Node }[] = [],
    programs: Node[] = [],
    calls: Node[] = [],
    writes = new Set<string>();
  $("script:not([src])").each((_, el) => {
    const code = $(el).html() || "",
      type = $(el).attr("type") || "";
    if (
      !code.trim() ||
      code.length > 1024 * 1024 ||
      !["", "text/javascript", "application/javascript", "module"].includes(
        type,
      )
    )
      return;
    let ast: Node;
    try {
      ast = parse(code, {
        ecmaVersion: "latest",
        sourceType: type === "module" ? "module" : "script",
      });
    } catch {
      return;
    }
    programs.push(ast);
    fullAncestor(ast, (node: Node, _state: unknown, chain: Node[]) => {
      ancestors.set(node, [...chain]);
      if (node.type === "FunctionDeclaration" && node.id) {
        const owner = chain.slice(0, -1).reverse().find(scope);
        if (owner) bindings.push({ id: node.id.name, value: node, owner });
      }
      if (node.type === "VariableDeclarator" && node.id.type === "Identifier") {
        const declaration = chain[chain.length - 2];
        const owner = chain
          .slice(0, -1)
          .reverse()
          .find(
            declaration?.kind === "var"
              ? (n: Node) => n.type === "Program" || functionNode(n)
              : scope,
          );
        if (owner) bindings.push({ id: node.id.name, value: node.init, owner });
      }
      if (
        node.type === "CallExpression" &&
        node.callee.type === "MemberExpression" &&
        name(node.callee.property) === "kendoGrid"
      )
        calls.push(node);
      if (
        node.type === "AssignmentExpression" &&
        node.left.type === "Identifier"
      )
        writes.add(node.left.name);
      if (
        node.type === "UpdateExpression" &&
        node.argument.type === "Identifier"
      )
        writes.add(node.argument.name);
    });
  });
  const resolve = (node: Node, seen = new Set<Node>()): Node => {
    if (!node || seen.has(node) || seen.size > 16) return undefined;
    seen = new Set(seen).add(node);
    if (node.type === "Identifier") {
      if (writes.has(node.name)) return undefined;
      const chain = (ancestors.get(node) || [])
        .slice(0, -1)
        .reverse()
        .filter(scope);
      for (const owner of chain) {
        if (
          functionNode(owner) &&
          owner.params?.some((p: Node) => p.name === node.name)
        )
          return undefined;
        const matches = bindings.filter(
          (b) => b.owner === owner && b.id === node.name,
        );
        if (matches.length)
          return matches.length === 1
            ? resolve(matches[0].value, seen)
            : undefined;
      }
      const globals = bindings.filter(
        (b) => b.owner.type === "Program" && b.id === node.name,
      );
      return globals.length === 1 ? resolve(globals[0].value, seen) : undefined;
    }
    if (
      node.type === "NewExpression" &&
      node.callee.type === "MemberExpression" &&
      name(node.callee.property) === "DataSource"
    )
      return resolve(node.arguments[0], seen);
    return node;
  };
  const grids: Grid[] = [];
  for (const call of calls) {
    const cfg = resolve(call.arguments[0]);
    const target = call.callee.object;
    const selector =
      target?.type === "CallExpression" &&
      ["$", "jQuery"].includes(target.callee?.name)
        ? literal(target.arguments[0])
        : undefined;
    const id = selector?.match(/^#([A-Za-z_][A-Za-z0-9_-]*)$/)?.[1] || "";
    if (!id || !$("[id]").filter((_, el) => $(el).attr("id") === id).length)
      continue;
    const ds = resolve(prop(cfg, "dataSource")),
      transport = resolve(prop(ds, "transport")),
      read = resolve(prop(transport, "read"));
    const url = literal(read) || literal(prop(read, "url")) || "";
    grids.push({ id, config: cfg, read, url, transport });
  }
  const explicit =
    configured.filterMode === "manual" || configured.filters.length > 0;
  let candidates = configured.gridId
    ? grids.filter((g) => g.id === configured.gridId)
    : configured.dataPath
      ? grids.filter((g) => g.url === configured.dataPath)
      : grids;
  if (!configured.gridId && !configured.dataPath && candidates.length > 1) {
    const studentGrids = candidates.filter((g) => {
      const m = mapColumns(resolve(prop(g.config, "columns")));
      return m.code && (m.fullName || (m.lastName && m.firstName));
    });
    if (studentGrids.length === 1) candidates = studentGrids;
  }
  const issues: string[] = [];
  let grid: Grid | undefined;
  if (candidates.length === 1) grid = candidates[0];
  else if (
    candidates.length > 1 &&
    (!explicit || !configured.dataPath || configured.gridId)
  )
    issues.push(
      "Màn hình có nhiều bảng dữ liệu phù hợp. Quản trị chọn mã bảng (gridId) để xác định đúng bảng sinh viên.",
    );
  else if (!explicit || !configured.dataPath)
    issues.push(
      "Chưa xác định được cấu hình của bảng sinh viên. Cần khai báo request/mã bảng từ màn hình thực tế.",
    );
  const profile: WebsiteConfig = {
    ...configured,
    filters: [...configured.filters],
  };
  if (grid && !configured.dataPath) {
    const schema = resolve(
      prop(resolve(prop(grid.config, "dataSource")), "schema"),
    );
    profile.itemsPath = literal(prop(schema, "data")) || profile.itemsPath;
    profile.totalPath = literal(prop(schema, "total")) || profile.totalPath;
    if (prop(schema, "parse") && !explicit)
      issues.push(
        "Bảng dùng schema.parse tùy biến. Cần ánh xạ JSON gốc trước khi tra cứu.",
      );
  }
  if (grid) {
    if (!profile.dataPath) profile.dataPath = grid.url;
    profile.gridId = grid.id || profile.gridId;
    const method =
      literal(prop(grid.read, "type")) || literal(prop(grid.read, "method"));
    if (
      !configured.dataPath &&
      method &&
      ["GET", "POST"].includes(method.toUpperCase())
    )
      profile.method = method.toUpperCase() as "GET" | "POST";
  }
  let origin: ScreenInspection["filterOrigin"] = explicit
    ? "manual"
    : "unknown";
  if (!explicit && grid) {
    profile.filters = [];
    origin = "bound";
    const pm = prop(grid.transport, "parameterMap");
    if (pm)
      issues.push(
        "Bảng dùng parameterMap tùy biến. Cần ánh xạ request rõ trước khi tìm kiếm.",
      );
    let data = resolve(prop(grid.read, "data"));
    const returned = (fn: Node): Node => {
      if (
        fn.type === "ArrowFunctionExpression" &&
        fn.body.type !== "BlockStatement"
      )
        return resolve(fn.body);
      const statements = fn.body?.body || [];
      const returns = statements.filter(
        (n: Node) => n.type === "ReturnStatement",
      );
      if (
        returns.length !== 1 ||
        statements.some(
          (n: Node) =>
            ![
              "ReturnStatement",
              "VariableDeclaration",
              "EmptyStatement",
            ].includes(n.type),
        )
      )
        return undefined;
      return resolve(returns[0].argument);
    };
    if (functionNode(data)) data = returned(data);
    if (data?.type === "CallExpression" && data.arguments.length === 0) {
      const fn = resolve(data.callee);
      if (functionNode(fn)) data = returned(fn);
    }
    const dataDeclared = !!prop(grid.read, "data");
    if (dataDeclared && data?.type !== "ObjectExpression")
      issues.push(
        "Hàm bộ lọc của bảng dùng biểu thức chưa hỗ trợ. Cần ánh xạ thủ công; không quét các form khác trên trang.",
      );
    else if (data) {
      const params = new Map<string, string>(),
        controls = new Map<string, string>();
      for (const entry of data.properties) {
        if (
          entry.type !== "Property" ||
          entry.computed ||
          entry.kind !== "init"
        ) {
          issues.push("Bộ lọc có thuộc tính động/spread chưa xác định được.");
          continue;
        }
        const param = name(entry.key);
        if (param === "__RequestVerificationToken") continue;
        const value = resolve(entry.value);
        let selector: string | undefined;
        if (
          value?.type === "CallExpression" &&
          value.arguments.length === 0 &&
          value.callee.type === "MemberExpression"
        ) {
          const member = value.callee,
            object = member.object;
          if (
            name(member.property) === "val" &&
            object.type === "CallExpression" &&
            ["$", "jQuery"].includes(object.callee?.name)
          )
            selector = literal(object.arguments[0]);
          if (
            name(member.property) === "value" &&
            object.type === "CallExpression" &&
            object.callee.type === "MemberExpression" &&
            name(object.callee.property) === "data" &&
            ["kendoDropDownList", "kendoComboBox"].includes(
              literal(object.arguments[0]) || "",
            ) &&
            object.callee.object.type === "CallExpression" &&
            ["$", "jQuery"].includes(object.callee.object.callee?.name)
          )
            selector = literal(object.callee.object.arguments[0]);
        }
        const control = selector?.match(/^#([A-Za-z_][A-Za-z0-9_-]*)$/)?.[1];
        if (!control || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(param)) {
          issues.push(
            "Một tham số của request tìm kiếm chưa có ánh xạ control rõ ràng.",
          );
          continue;
        }
        const element = $("[id]")
          .filter((_, el) => $(el).attr("id") === control)
          .first();
        if (
          !element.length ||
          ["hidden", "password", "submit", "button"].includes(
            element.attr("type") || "",
          )
        ) {
          issues.push(
            "Request có tham số ẩn/không phải bộ lọc hiển thị. Quản trị cần ánh xạ tham số này.",
          );
          continue;
        }
        if (params.has(param)) {
          if (params.get(param) !== control)
            issues.push("Một tham số đang gắn với nhiều control khác nhau.");
          continue;
        }
        if (controls.has(control) && controls.get(control) !== param) {
          issues.push(
            "Một control đang gắn với nhiều tham số khác nhau. Cần xác nhận ánh xạ.",
          );
          continue;
        }
        params.set(param, control);
        controls.set(control, param);
        const label =
          $("label")
            .filter((_, el) => $(el).attr("for") === control)
            .first()
            .text()
            .trim() ||
          element.attr("placeholder") ||
          param;
        profile.filters.push({
          id: param,
          label,
          param,
          control,
          optionsPath: "",
          optionsItems: "",
          valueField: "Value",
          textField: "Text",
        });
      }
    }
  }
  if (!profile.dataPath)
    issues.push("Chưa có endpoint đọc danh sách sinh viên.");
  if (profile.filters.length > MAX_SCREEN_FILTERS)
    issues.push(
      `Bảng có ${profile.filters.length} bộ lọc, vượt phạm vi ${MAX_SCREEN_FILTERS} của bản này. Cần cấu hình riêng; không bỏ bớt bộ lọc.`,
    );
  const parsed = websiteSchema.safeParse(profile);
  if (!parsed.success)
    issues.push(
      ...parsed.error.issues.map((i) =>
        i.path[0] === "filters"
          ? "Ánh xạ bộ lọc chưa hợp lệ (tên, số lượng hoặc tham số trùng/trường hệ thống)."
          : "Cấu hình request màn hình chưa hợp lệ.",
      ),
    );
  return {
    profile: parsed.success ? parsed.data : profile,
    mapping: grid ? mapColumns(resolve(prop(grid.config, "columns"))) : {},
    issues: [...new Set(issues)],
    gridId: grid?.id || "",
    filterOrigin: origin,
  };
}
