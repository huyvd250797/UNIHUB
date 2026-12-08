"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { type PortalContext } from "@/lib/portal";
import { api } from "@/lib/client-api";
const Context = createContext<{
  context: PortalContext;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}>({
  context: { mode: "setup", demoEnabled: false, user: null, institutions: [] },
  loading: true,
  error: "",
  refresh: async () => {},
});
export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [context, setContext] = useState<PortalContext>({
    mode: "setup",
    demoEnabled: false,
    user: null,
    institutions: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const data = await api<PortalContext>("/api/context");
      setContext(data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được cấu hình.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const listener = () => {
      void refresh();
    };
    window.addEventListener("focus", listener);
    const id = setInterval(listener, 60000);
    return () => {
      window.removeEventListener("focus", listener);
      clearInterval(id);
    };
  }, [refresh]);
  return (
    <Context.Provider value={{ context, loading, error, refresh }}>
      {children}
    </Context.Provider>
  );
}
export const usePortal = () => useContext(Context);
