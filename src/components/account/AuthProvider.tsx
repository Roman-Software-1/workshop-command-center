import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const AuthContext = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: true });
export const useAccount = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    let version = 0;
    let verifiedId: string | null = null;
    let checking = false;
    let retries = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const clearRetry = () => { clearTimeout(retryTimer); retryTimer = undefined; };
    const retry = () => {
      if (!active || retries >= 3) return;
      clearRetry();
      retries++;
      retryTimer = setTimeout(() => { retryTimer = undefined; void verifyUser(); }, 5000);
    };
    async function verifyUser() {
      if (!active || checking) return;
      checking = true;
      const checkVersion = version;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!active || version !== checkVersion) return;
        if (error) {
          // A temporary network failure is not a logout. Keep the last verified
          // identity and retry; never restore an identity from unverified storage.
          if (error.name === "AuthRetryableFetchError" || error.status === 0 || (error.status ?? 0) >= 500) retry();
          return;
        }
        clearRetry();
        retries = 0;
        const nextId = data.user?.id ?? null;
        setUser(data.user);
        if (nextId !== verifiedId) {
          verifiedId = nextId;
          void router.invalidate();
          if (nextId) void queryClient.invalidateQueries();
        }
      } catch {
        if (active && version === checkVersion) retry();
      } finally {
        checking = false;
        if (active && version === checkVersion) setLoading(false);
      }
    }
    const recheck = () => { retries = 0; clearRetry(); void verifyUser(); };
    const onVisible = () => { if (document.visibilityState === "visible") recheck(); };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      version++;
      clearRetry();
      retries = 0;
      verifiedId = session?.user.id ?? null;
      setUser(session?.user ?? null);
      setLoading(false);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    void verifyUser();
    window.addEventListener("online", recheck);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearRetry();
      window.removeEventListener("online", recheck);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", onVisible);
      subscription.unsubscribe();
    };
  }, [queryClient, router]);
  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}