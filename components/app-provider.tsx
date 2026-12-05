"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CloudStore } from "@/lib/data/cloud";
import { LocalStore } from "@/lib/data/local";
import { thaiError, type Store } from "@/lib/data/store";
import { cloudConfigured } from "@/lib/supabase/client";
import { defaultBusiness, inkOn } from "@/lib/doc";
import type { Business } from "@/lib/types";

interface Ctx {
  store: Store;
  business: Business;
  setBusiness: (b: Business) => Promise<void>;
  email: string;
  ready: boolean;
  error: string;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}

export function applyBrand(color: string) {
  document.documentElement.style.setProperty("--brand", color);
  document.documentElement.style.setProperty("--brand-ink", inkOn(color));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const store = useMemo<Store>(() => (cloudConfigured() ? new CloudStore() : new LocalStore()), []);
  const [business, setB] = useState<Business>(defaultBusiness());
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    store
      .init()
      .then((r) => {
        setB(r.business);
        setEmail(r.email);
        applyBrand(r.business.color);
        setReady(true);
      })
      .catch((e) => setError(thaiError(e)));
  }, [store]);

  const setBusiness = useCallback(
    async (b: Business) => {
      await store.saveBusiness(b);
      setB(b);
      applyBrand(b.color);
    },
    [store],
  );

  return <AppCtx.Provider value={{ store, business, setBusiness, email, ready, error }}>{children}</AppCtx.Provider>;
}
