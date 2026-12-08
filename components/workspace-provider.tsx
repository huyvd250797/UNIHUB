"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useParams, usePathname } from "next/navigation";
import { makeDemo } from "@/lib/demo";
import {
  type Student,
  type Filters,
  type ColumnKey,
  blankFilters,
  defaultColumns,
} from "@/lib/student";
import { type Institution, demoInstitutions } from "@/lib/portal";
import { usePortal } from "./portal-provider";
import { api } from "@/lib/client-api";
export type ExportRecord = {
  id: string;
  name: string;
  rows: number;
  columns: number;
  created: string;
  scope: string;
  blob: Blob;
};
type Source = {
  kind: "demo" | "excel" | "live" | "website" | "unconfigured";
  name: string;
  fetchedAt?: string;
};
type State = {
  students: Student[];
  source: Source;
  unit: Institution | null;
  canExport: boolean;
  isManager: boolean;
  dataLoading: boolean;
  dataError: string;
  refreshData: () => Promise<void>;
  invalidateData: () => void;
  replaceData: (rows: Student[], name: string) => void;
  resetDemo: () => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  columns: ColumnKey[];
  setColumns: (v: ColumnKey[]) => void;
  selected: string[];
  setSelected: (v: string[]) => void;
  history: ExportRecord[];
  addExport: (e: ExportRecord) => void;
  toast: (v: string) => void;
  theme: string;
  setTheme: (v: string) => void;
};
const Context = createContext<State | null>(null);
export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { unit } = useParams<{ unit?: string }>();
  const { context } = usePortal();
  return (
    <ScopedWorkspace
      key={`${unit || "portal"}:${context.user?.id || "anonymous"}`}
      slug={unit}
    >
      {children}
    </ScopedWorkspace>
  );
}
function demoRows(slug?: string) {
  const rows = makeDemo();
  return slug === "demo-dntu"
    ? rows.slice(0, 32).map((s, i) => ({
        ...s,
        code: `DNTU${String(i + 1).padStart(5, "0")}`,
        className: `DNTU-${s.className}`,
      }))
    : rows;
}
function ScopedWorkspace({
  children,
  slug,
}: {
  children: React.ReactNode;
  slug?: string;
}) {
  const portal = usePortal();
  const path = usePathname();
  const unit =
    portal.context.institutions.find((u) => u.slug === slug) ||
    (portal.context.demoEnabled
      ? demoInstitutions.find((u) => u.slug === slug)
      : null) ||
    null;
  const demo = !!unit?.demo;
  const [students, setStudents] = useState<Student[]>([]);
  const [source, setSource] = useState<Source>({
    kind: "unconfigured",
    name: "Chưa lấy dữ liệu",
  });
  const [filters, setFilters] = useState<Filters>({ ...blankFilters });
  const [columns, setColumns] = useState<ColumnKey[]>([...defaultColumns]);
  const [selected, setSelected] = useState<string[]>([]);
  const [history, setHistory] = useState<ExportRecord[]>([]);
  const [message, setMessage] = useState("");
  const [theme, setThemeState] = useState("system");
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const abort = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const resetState = () => {
    setFilters({ ...blankFilters });
    setColumns([...defaultColumns]);
    setSelected([]);
    setHistory([]);
  };
  const refreshData = useCallback(async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const version = ++revision.current;
    resetState();
    setStudents([]);
    setDataError("");
    if (demo) {
      setStudents(demoRows(slug));
      setSource({ kind: "demo", name: `${unit?.code} · Bộ dữ liệu minh họa` });
      setDataLoading(false);
      return;
    }
    setSource({ kind: "unconfigured", name: "Chưa lấy dữ liệu" });
    if (!unit) return;
    setDataLoading(true);
    try {
      const result = await api<{
        students: Student[];
        source: { name: string };
        mode?: "website";
        fetchedAt: string;
      }>(`/api/institutions/${unit.id}/students`, {
        signal: controller.signal,
      });
      if (version !== revision.current || controller.signal.aborted) return;
      setStudents(result.students);
      setSource({
        kind: result.mode === "website" ? "website" : "live",
        name: result.source.name,
        fetchedAt: result.fetchedAt,
      });
    } catch (e) {
      if (!controller.signal.aborted)
        setDataError(
          e instanceof Error ? e.message : "Không lấy được dữ liệu nguồn.",
        );
    } finally {
      if (version === revision.current) setDataLoading(false);
    }
  }, [unit?.id, demo, slug]);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const studentPage = path.includes("/students");
  useEffect(() => {
    if (
      unit &&
      unit.student_module &&
      studentPage &&
      sourceRef.current.kind === "unconfigured"
    )
      void refreshData();
    return () => {
      abort.current?.abort();
      revision.current++;
    };
  }, [unit?.id, studentPage, refreshData]);
  useEffect(() => {
    try {
      const t = localStorage.getItem("unihub-theme");
      if (t && ["light", "dark", "system"].includes(t)) setThemeState(t);
    } catch {}
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      (document.documentElement.dataset.theme =
        theme === "system" ? (mq.matches ? "dark" : "light") : theme);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  const setTheme = (v: string) => {
    setThemeState(v);
    try {
      localStorage.setItem("unihub-theme", v);
    } catch {}
  };
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => {
      if (source.kind === "excel") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [source.kind]);
  const toast = useCallback((v: string) => setMessage(v), []);
  const manager =
    !!unit && (unit.role === "global_admin" || unit.role === "unit_admin");
  if (slug && portal.loading)
    return (
      <div className="empty panel">
        <h2>Đang tải workspace…</h2>
      </div>
    );
  if (slug && !unit)
    return (
      <div className="empty panel">
        <h2>Không có quyền truy cập workspace</h2>
        <a className="button" href="/">
          Về danh sách đơn vị
        </a>
      </div>
    );
  return (
    <Context.Provider
      value={{
        students,
        source,
        unit,
        canExport: !!unit?.can_export,
        isManager: manager,
        dataLoading,
        dataError,
        refreshData,
        invalidateData: () => {
          abort.current?.abort();
          revision.current++;
          setStudents([]);
          setSource({ kind: "unconfigured", name: "Chưa lấy dữ liệu" });
          setDataLoading(false);
          setDataError("");
          resetState();
        },
        replaceData: (rows, name) => {
          abort.current?.abort();
          revision.current++;
          setDataLoading(false);
          setDataError("");
          setStudents(rows);
          setSource({ kind: "excel", name });
          resetState();
        },
        resetDemo: () => {
          if (demo) {
            setStudents(demoRows(slug));
            setSource({
              kind: "demo",
              name: `${unit?.code} · Bộ dữ liệu minh họa`,
            });
            resetState();
          } else void refreshData();
        },
        filters,
        setFilters,
        columns,
        setColumns,
        selected,
        setSelected,
        history,
        addExport: (e) => setHistory((prev) => [e, ...prev].slice(0, 10)),
        toast,
        theme,
        setTheme,
      }}
    >
      {children}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Thiếu WorkspaceProvider");
  return value;
}
