import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthCtx {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, session: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Supabase refreshes the login whenever the tab regains focus. Keep the same
    // user object unless the person or their details actually changed, so pages
    // don't reload their data (and wipe half-filled forms) on every tab switch.
    const apply = (event: AuthChangeEvent | "INITIAL", s: Session | null) => {
      setSession(s);
      setUser((prev) => {
        const next = s?.user ?? null;
        if (event === "USER_UPDATED") return next;
        if (prev && next && prev.id === next.id) return prev;
        return next;
      });
      setLoading(false);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((e, s) => apply(e, s));
    supabase.auth.getSession().then(({ data: { session: s } }) => apply("INITIAL", s));
    return () => subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);
  const value = useMemo(() => ({ user, session, loading, signOut }), [user, session, loading, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
